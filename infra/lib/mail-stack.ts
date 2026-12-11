import { Stack, type StackProps } from 'aws-cdk-lib';
import * as route53 from 'aws-cdk-lib/aws-route53';
import * as ses from 'aws-cdk-lib/aws-ses';
import type { Construct } from 'constructs';

export interface MailStackProps extends StackProps {
  readonly hostedZone: { readonly zoneName: string; readonly hostedZoneId: string };
  /** Cole's inbox for signup notifications. */
  readonly notifyTo: string;
}

/**
 * SES identities, account-wide, so one stack owns them rather than each site
 * stack racing to create the same domain.
 *
 * The account starts in the SES sandbox, where both sender and recipient must be
 * verified. The domain verifies itself through the DKIM records this writes;
 * Cole's address gets an email from AWS with a link he has to click before the
 * first notification can be delivered. Mailing the whole list when the site is
 * finished needs production access requested in the console — the sandbox only
 * reaches verified addresses.
 */
export class MailStack extends Stack {
  constructor(scope: Construct, id: string, props: MailStackProps) {
    super(scope, id, props);

    const zone = route53.HostedZone.fromHostedZoneAttributes(
      this,
      'Zone',
      props.hostedZone,
    );
    new ses.EmailIdentity(this, 'Domain', {
      identity: ses.Identity.publicHostedZone(zone),
    });
    new ses.EmailIdentity(this, 'NotifyRecipient', {
      identity: ses.Identity.email(props.notifyTo),
    });
  }
}
