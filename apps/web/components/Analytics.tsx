"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { captureAttribution } from "@/lib/attribution";
import { GADS_ID, GA_ID, META_PIXEL_ID } from "@/lib/analytics";

/** El panel y el aula son privados: no se miden. */
const PRIVATE_PREFIXES = ["/admin", "/aula"];

export function Analytics() {
  const pathname = usePathname();
  const isPrivate = PRIVATE_PREFIXES.some(prefix => pathname.startsWith(prefix));

  useEffect(() => {
    if (!isPrivate) captureAttribution();
  }, [isPrivate]);

  // Next navega sin recargar: cada cambio de página se avisa como visita nueva.
  useEffect(() => {
    if (isPrivate) return;
    window.fbq?.("track", "PageView");
    if (GA_ID) window.gtag?.("config", GA_ID, { page_path: pathname });
  }, [pathname, isPrivate]);

  if (isPrivate) return null;
  const googleId = GA_ID || GADS_ID;

  return (
    <>
      {META_PIXEL_ID ? (
        <Script id="meta-pixel" strategy="afterInteractive">{`
!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
fbq('init','${META_PIXEL_ID}');fbq('track','PageView');`}</Script>
      ) : null}
      {googleId ? (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${googleId}`}
            strategy="afterInteractive"
          />
          <Script id="gtag-init" strategy="afterInteractive">{`
window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}window.gtag=gtag;
gtag('js',new Date());${GA_ID ? `gtag('config','${GA_ID}',{send_page_view:false});` : ""}${GADS_ID ? `gtag('config','${GADS_ID}');` : ""}`}</Script>
        </>
      ) : null}
    </>
  );
}
