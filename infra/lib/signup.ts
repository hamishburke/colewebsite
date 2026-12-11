import * as path from 'node:path';
import { Duration, RemovalPolicy } from 'aws-cdk-lib';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as logs from 'aws-cdk-lib/aws-logs';
import { Construct } from 'constructs';

export interface SignupProps {
  readonly siteEnv: 'prod' | 'test';
  /** Cole's address. In the SES sandbox it must be a verified identity. */
  readonly notifyTo: string;
  /** An address on the SES-verified domain. */
  readonly notifyFrom: string;
}

/** The notify-me list: one table and the function that writes to it. */
export class Signup extends Construct {
  readonly url: lambda.FunctionUrl;
  readonly fn: lambda.Function;

  constructor(scope: Construct, id: string, props: SignupProps) {
    super(scope, id);
    const isProduction = props.siteEnv === 'prod';

    // The list is the one thing on this site that cannot be rebuilt from git or
    // Contentful, so production keeps it through a stack deletion.
    const table = new dynamodb.TableV2(this, 'Table', {
      partitionKey: { name: 'email', type: dynamodb.AttributeType.STRING },
      billing: dynamodb.Billing.onDemand(),
      pointInTimeRecoverySpecification: { pointInTimeRecoveryEnabled: isProduction },
      removalPolicy: isProduction ? RemovalPolicy.RETAIN : RemovalPolicy.DESTROY,
    });

    this.fn = new lambda.Function(this, 'Function', {
      runtime: lambda.Runtime.NODEJS_22_X,
      architecture: lambda.Architecture.ARM_64,
      handler: 'index.handler',
      code: lambda.Code.fromAsset(path.join(__dirname, '..', 'functions', 'signup')),
      memorySize: 256,
      timeout: Duration.seconds(10),
      environment: {
        TABLE_NAME: table.tableName,
        NOTIFY_TO: props.notifyTo,
        NOTIFY_FROM: props.notifyFrom,
        SITE_LABEL: props.siteEnv,
      },
      logGroup: new logs.LogGroup(this, 'Logs', {
        retention: logs.RetentionDays.ONE_MONTH,
        removalPolicy: RemovalPolicy.DESTROY,
      }),
    });

    table.grant(this.fn, 'dynamodb:PutItem');
    this.fn.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['ses:SendEmail'],
        // In the sandbox SES authorises against the recipient's identity as well
        // as the sender's, so naming only the domain identity is denied.
        resources: [
          `arn:aws:ses:${this.fn.env.region}:${this.fn.env.account}:identity/*`,
        ],
      }),
    );

    // AWS_IAM, so the only caller that can sign is CloudFront's origin access
    // control. A public URL would skip the distribution and its headers.
    this.url = this.fn.addFunctionUrl({ authType: lambda.FunctionUrlAuthType.AWS_IAM });
  }
}
