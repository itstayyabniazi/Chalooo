// Google blocks sign-in inside apps' built-in browsers (Instagram, Facebook,
// Snapchat, LinkedIn…). Spot them so we can ask the person to open Chrome.

const IN_APP = /(Instagram|FBAN|FBAV|FB_IAB|FBIOS|Messenger|Snapchat|LinkedInApp|Line\/|MicroMessenger|TikTok|musical_ly|Twitter)/i

export function isInAppBrowser(userAgent: string = navigator.userAgent): boolean {
  return IN_APP.test(userAgent)
}

export function isAndroid(userAgent: string = navigator.userAgent): boolean {
  return /Android/i.test(userAgent)
}

/** An Android link that opens this page in Chrome. */
export function chromeIntentUrl(href: string = window.location.href): string {
  const url = new URL(href)
  return `intent://${url.host}${url.pathname}${url.search}#Intent;scheme=${url.protocol.replace(':', '')};package=com.android.chrome;end`
}
