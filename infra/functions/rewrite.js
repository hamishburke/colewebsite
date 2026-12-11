/**
 * CloudFront Function, viewer-request.
 *
 * S3 as a plain origin (not a website endpoint) will not resolve /about on its
 * own, and Astro builds with `format: 'directory'`, so map clean URLs onto the
 * index.html files that actually exist.
 */
/**
 * Agents that ask for Markdown get the page's .md twin instead of its HTML. The
 * rewrite happens before the cache lookup, so the two never share a cache entry.
 * Only pages listed here have a twin; any other page answers with HTML whatever
 * was asked for, because a Function cannot try one object and fall back.
 */
var MARKDOWN_TWINS = { '/index.html': '/index.md' };

function negotiate(request) {
  var accept = request.headers.accept;
  var twin = MARKDOWN_TWINS[request.uri];
  if (twin && accept && accept.value.indexOf('text/markdown') > -1) request.uri = twin;
}

function handler(event) {
  var request = event.request;
  var uri = request.uri;

  if (uri.endsWith('/')) {
    request.uri = uri + 'index.html';
  } else if (!uri.includes('.')) {
    request.uri = uri + '/index.html';
  }
  negotiate(request);

  return request;
}
