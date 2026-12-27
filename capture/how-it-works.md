# How it works

Deep mode: what the site's JavaScript is made of and what its start page did while we watched.

## Its JavaScript

Analysed 7 script(s) from https://fmhy.net/video: 5 module(s), 796 endpoint(s), 1 route(s), bundled with vite.

Evidence ev_16c82e6a765dfeec7548e78154cfca6442a099e627cf6db00a1532e6298e3104.

```json
{
  "api_operations": [],
  "app_kind": "unknown",
  "bundlers": [
    "vite"
  ],
  "dialogs": [],
  "edges": [
    {
      "from": "event:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#a:transitionend",
      "kind": "handled-by",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#d@9"
    },
    {
      "from": "event:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#d:error",
      "kind": "handled-by",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#d.addEventListener(error)@20"
    },
    {
      "from": "event:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#d:load",
      "kind": "handled-by",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#m@13"
    },
    {
      "from": "event:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#window:click",
      "kind": "handled-by",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#window.addEventListener(click)@20"
    },
    {
      "from": "event:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#window:hashchange",
      "kind": "handled-by",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#window.addEventListener(hashchange)@20"
    },
    {
      "from": "event:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#window:popstate",
      "kind": "handled-by",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#window.addEventListener(popstate)@20"
    },
    {
      "from": "event:fmhy.net/assets/chunks/theme.C07djTIU.js#S:animationcancel",
      "kind": "handled-by",
      "to": "fn:fmhy.net/assets/chunks/theme.C07djTIU.js#u@4"
    },
    {
      "from": "event:fmhy.net/assets/chunks/theme.C07djTIU.js#S:animationend",
      "kind": "handled-by",
      "to": "fn:fmhy.net/assets/chunks/theme.C07djTIU.js#u@4"
    },
    {
      "from": "event:fmhy.net/assets/chunks/theme.C07djTIU.js#S:animationstart",
      "kind": "handled-by",
      "to": "fn:fmhy.net/assets/chunks/theme.C07djTIU.js#f@4"
    },
    {
      "from": "event:fmhy.net/assets/chunks/theme.C07djTIU.js#a:blur",
      "kind": "handled-by",
      "to": "fn:fmhy.net/assets/chunks/theme.C07djTIU.js#s@4"
    },
    {
      "from": "event:fmhy.net/assets/chunks/theme.C07djTIU.js#document:click",
      "kind": "handled-by",
      "to": "fn:fmhy.net/assets/chunks/theme.C07djTIU.js#s@4"
    },
    {
      "from": "event:fmhy.net/assets/chunks/theme.C07djTIU.js#document:focusin",
      "kind": "handled-by",
      "to": "fn:fmhy.net/assets/chunks/theme.C07djTIU.js#lf@6"
    },
    {
      "from": "event:fmhy.net/assets/chunks/theme.C07djTIU.js#document:focusin",
      "kind": "handled-by",
      "to": "fn:fmhy.net/assets/chunks/theme.C07djTIU.js#p@6"
    },
    {
      "from": "event:fmhy.net/assets/chunks/theme.C07djTIU.js#document:focusout",
      "kind": "handled-by",
      "to": "fn:fmhy.net/assets/chunks/theme.C07djTIU.js#m@6"
    },
    {
      "from": "event:fmhy.net/assets/chunks/theme.C07djTIU.js#document:touchend",
      "kind": "handled-by",
      "to": "fn:fmhy.net/assets/chunks/theme.C07djTIU.js#document.addEventListener(touchend)@8"
    },
    {
      "from": "event:fmhy.net/assets/chunks/theme.C07djTIU.js#document:touchstart",
      "kind": "handled-by",
      "to": "fn:fmhy.net/assets/chunks/theme.C07djTIU.js#document.addEventListener(touchstart)@8"
    },
    {
      "from": "event:fmhy.net/assets/chunks/theme.C07djTIU.js#e:click",
      "kind": "handled-by",
      "to": "fn:fmhy.net/assets/chunks/theme.C07djTIU.js#Co@8"
    },
    {
      "from": "event:fmhy.net/assets/chunks/theme.C07djTIU.js#e:mousedown",
      "kind": "handled-by",
      "to": "fn:fmhy.net/assets/chunks/theme.C07djTIU.js#Co@8"
    },
    {
      "from": "event:fmhy.net/assets/chunks/theme.C07djTIU.js#e:touchstart",
      "kind": "handled-by",
      "to": "fn:fmhy.net/assets/chunks/theme.C07djTIU.js#Uf@8"
    },
    {
      "from": "event:fmhy.net/assets/chunks/theme.C07djTIU.js#f:focusScope.autoFocusOnUnmount",
      "kind": "handled-by",
      "to": "fn:fmhy.net/assets/chunks/theme.C07djTIU.js#w@4"
    },
    {
      "from": "event:fmhy.net/assets/chunks/theme.C07djTIU.js#n:change",
      "kind": "handled-by",
      "to": "fn:fmhy.net/assets/chunks/theme.C07djTIU.js#i@4"
    },
    {
      "from": "event:fmhy.net/assets/chunks/theme.C07djTIU.js#o:focusin",
      "kind": "handled-by",
      "to": "fn:fmhy.net/assets/chunks/theme.C07djTIU.js#s@4"
    },
    {
      "from": "event:fmhy.net/assets/chunks/theme.C07djTIU.js#o:pointerdown",
      "kind": "handled-by",
      "to": "fn:fmhy.net/assets/chunks/theme.C07djTIU.js#l@4"
    },
    {
      "from": "event:fmhy.net/assets/chunks/theme.C07djTIU.js#t:touchcancel",
      "kind": "handled-by",
      "to": "fn:fmhy.net/assets/chunks/theme.C07djTIU.js#Mf@8"
    },
    {
      "from": "event:fmhy.net/assets/chunks/theme.C07djTIU.js#t:touchend",
      "kind": "handled-by",
      "to": "fn:fmhy.net/assets/chunks/theme.C07djTIU.js#jf@8"
    },
    {
      "from": "event:fmhy.net/assets/chunks/theme.C07djTIU.js#u:focusScope.autoFocusOnMount",
      "kind": "handled-by",
      "to": "fn:fmhy.net/assets/chunks/theme.C07djTIU.js#m@6"
    },
    {
      "from": "event:fmhy.net/assets/chunks/theme.C07djTIU.js#window:auxclick",
      "kind": "handled-by",
      "to": "fn:fmhy.net/assets/chunks/theme.C07djTIU.js#S@4"
    },
    {
      "from": "event:fmhy.net/assets/chunks/theme.C07djTIU.js#window:click",
      "kind": "handled-by",
      "to": "fn:fmhy.net/assets/chunks/theme.C07djTIU.js#S@4"
    },
    {
      "from": "event:fmhy.net/assets/chunks/theme.C07djTIU.js#window:click",
      "kind": "handled-by",
      "to": "fn:fmhy.net/assets/chunks/theme.C07djTIU.js#w@4"
    },
    {
      "from": "event:fmhy.net/assets/chunks/theme.C07djTIU.js#window:click",
      "kind": "handled-by",
      "to": "fn:fmhy.net/assets/chunks/theme.C07djTIU.js#window.addEventListener(click)@8"
    },
    {
      "from": "event:fmhy.net/assets/chunks/theme.C07djTIU.js#window:click",
      "kind": "handled-by",
      "to": "fn:fmhy.net/assets/chunks/theme.C07djTIU.js#ye@3"
    },
    {
      "from": "event:fmhy.net/assets/chunks/theme.C07djTIU.js#window:keydown",
      "kind": "handled-by",
      "to": "fn:fmhy.net/assets/chunks/theme.C07djTIU.js#n@4"
    },
    {
      "from": "event:fmhy.net/assets/chunks/theme.C07djTIU.js#window:keyup",
      "kind": "handled-by",
      "to": "fn:fmhy.net/assets/chunks/theme.C07djTIU.js#o@4"
    },
    {
      "from": "event:fmhy.net/assets/chunks/theme.C07djTIU.js#window:mousedown",
      "kind": "handled-by",
      "to": "fn:fmhy.net/assets/chunks/theme.C07djTIU.js#T@7"
    },
    {
      "from": "event:fmhy.net/assets/chunks/theme.C07djTIU.js#window:mousedown",
      "kind": "handled-by",
      "to": "fn:fmhy.net/assets/chunks/theme.C07djTIU.js#window.addEventListener(mousedown)@8"
    },
    {
      "from": "event:fmhy.net/assets/chunks/theme.C07djTIU.js#window:mousemove",
      "kind": "handled-by",
      "to": "fn:fmhy.net/assets/chunks/theme.C07djTIU.js#window.addEventListener(mousemove)@8"
    },
    {
      "from": "event:fmhy.net/assets/chunks/theme.C07djTIU.js#window:mouseover",
      "kind": "handled-by",
      "to": "fn:fmhy.net/assets/chunks/theme.C07djTIU.js#w@4"
    },
    {
      "from": "event:fmhy.net/assets/chunks/theme.C07djTIU.js#window:pageshow",
      "kind": "handled-by",
      "to": "fn:fmhy.net/assets/chunks/theme.C07djTIU.js#window.addEventListener(pageshow)@8"
    },
    {
      "from": "event:fmhy.net/assets/chunks/theme.C07djTIU.js#window:resize",
      "kind": "handled-by",
      "to": "fn:fmhy.net/assets/chunks/theme.C07djTIU.js#SI@8"
    },
    {
      "from": "event:fmhy.net/assets/chunks/theme.C07djTIU.js#window:resize",
      "kind": "handled-by",
      "to": "fn:fmhy.net/assets/chunks/theme.C07djTIU.js#n@4"
    },
    {
      "from": "event:fmhy.net/assets/chunks/theme.C07djTIU.js#window:scroll",
      "kind": "handled-by",
      "to": "fn:fmhy.net/assets/chunks/theme.C07djTIU.js#o@4"
    },
    {
      "from": "event:fmhy.net/assets/chunks/theme.C07djTIU.js#window:scroll",
      "kind": "handled-by",
      "to": "fn:fmhy.net/assets/chunks/theme.C07djTIU.js#pe@3"
    },
    {
      "from": "event:static.cloudflareinsights.com/beacon.min.js#document:visibilitychange",
      "kind": "handled-by",
      "to": "fn:static.cloudflareinsights.com/beacon.min.js#document.addEventListener(visibilitychange)@1"
    },
    {
      "from": "event:static.cloudflareinsights.com/beacon.min.js#o:readystatechange",
      "kind": "handled-by",
      "to": "fn:static.cloudflareinsights.com/beacon.min.js#o.onreadystatechange@1"
    },
    {
      "from": "event:static.cloudflareinsights.com/beacon.min.js#window.navigation:navigate",
      "kind": "handled-by",
      "to": "fn:static.cloudflareinsights.com/beacon.min.js#t@1"
    },
    {
      "from": "event:static.cloudflareinsights.com/beacon.min.js#window:load",
      "kind": "handled-by",
      "to": "fn:static.cloudflareinsights.com/beacon.min.js#window.addEventListener(load)@1"
    },
    {
      "from": "event:static.cloudflareinsights.com/beacon.min.js#window:popstate",
      "kind": "handled-by",
      "to": "fn:static.cloudflareinsights.com/beacon.min.js#window.addEventListener(popstate)@1"
    },
    {
      "from": "fn:fmhy.net/assets/app.DbK00UFt.js#S@1",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/app.DbK00UFt.js#F@1"
    },
    {
      "from": "fn:fmhy.net/assets/app.DbK00UFt.js#S@1",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/app.DbK00UFt.js#T@1"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#$e@9",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#io@9"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#$n@9",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#Di@5"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#$n@9",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#Z@5"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#$o@15",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#Ts@15"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#$o@15",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#Z@5"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#$o@15",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#ir@15"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#$o@15",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#z@9"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#$options@15",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#Po@15"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#$parent@15",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#nr@15"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#$r@5",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#vn@5"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#$root@15",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#nr@15"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#$u@15",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#At@15"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#$u@15",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#Ie@5"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#$u@15",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#Mo@15"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#$u@15",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#Mr@15"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#$u@15",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#lr@15"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#$u@15",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#o@9"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#$u@15",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#or@15"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#$u@15",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#s@13"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#Ac@13",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#K@5"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#Ac@13",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#Tn@15"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#Ac@13",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#_s@13"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#Ac@13",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#mo@13"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#Ac@13",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#o@9"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#Ac@13",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#oe@5"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#Af@20",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#Pr@20"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#Af@20",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#Tf@20"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#Al@20",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#du@20"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#Ar@15",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#et@15"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#Bc@15",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#To@15"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#Bf@20",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#$e@9"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#Bf@20",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#Af@20"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#Bf@20",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#Bt@9"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#Bf@20",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#Cs@20"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#Bf@20",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#ct@20"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#Bf@20",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#le@15"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#Bf@20",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#xf@20"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#Bt@9",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#gs@9"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#Bt@9",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#ot@9"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#Bu.beforeMount@19",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#en@19"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#Bu.beforeUnmount@19",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#en@19"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#Bu.updated@19",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#en@19"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#Ca@15",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#fs@5"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#Ca@15",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#rs@5"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#Ca@15",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#us@5"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#Ca@15",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#yn@5"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#Cf@20",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#ze@15"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#Cs@20",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#Cf@20"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#Cs@20",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#vs@13"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#Cu@9",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#lo@9"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#D@15",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#G@15"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#D@15",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#te@15"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#Du@15",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#Er@15"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#Ea@15",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#lr@15"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#Ea@15",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#or@15"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#Ef@20",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#Or@20"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#Ef@20",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#un@9"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#El@20",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#eu@20"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#Er@15",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#La@15"
    },
    {
      "from": "fn:fmhy.net/assets/chunks/framework.Bk2po5Uk.js#Er@15",
      "kind": "calls",
      "to": "fn:fmhy.net/assets/chunks/framework.Bk2po5
```

## Ten seconds of it

Watched https://fmhy.net/video for 10000ms: 0 request outline(s), 33 console entr(y/ies).

Evidence ev_399089c1a66e4da8f937328d4118fd2016da009a6c55d172f239be701106c838.

```json
{
  "accessibility": null,
  "console": {
    "count": 33,
    "entries": [
      {
        "level": "error",
        "source": "console-api"
      },
      {
        "level": "warning",
        "source": "other"
      },
      {
        "level": "error",
        "source": "network"
      },
      {
        "level": "error",
        "source": "network"
      },
      {
        "level": "error",
        "source": "network"
      },
      {
        "level": "error",
        "source": "network"
      },
      {
        "level": "error",
        "source": "network"
      },
      {
        "level": "error",
        "source": "network"
      },
      {
        "level": "error",
        "source": "network"
      },
      {
        "level": "error",
        "source": "network"
      },
      {
        "level": "error",
        "source": "network"
      },
      {
        "level": "error",
        "source": "network"
      },
      {
        "level": "error",
        "source": "network"
      },
      {
        "level": "error",
        "source": "network"
      },
      {
        "level": "error",
        "source": "network"
      },
      {
        "level": "error",
        "source": "network"
      },
      {
        "level": "error",
        "source": "network"
      },
      {
        "level": "error",
        "source": "network"
      },
      {
        "level": "error",
        "source": "network"
      },
      {
        "level": "error",
        "source": "network"
      },
      {
        "level": "error",
        "source": "network"
      },
      {
        "level": "error",
        "source": "network"
      },
      {
        "level": "error",
        "source": "network"
      },
      {
        "level": "error",
        "source": "network"
      },
      {
        "level": "error",
        "source": "network"
      },
      {
        "level": "error",
        "source": "network"
      },
      {
        "level": "error",
        "source": "network"
      },
      {
        "level": "error",
        "source": "network"
      },
      {
        "level": "error",
        "source": "network"
      },
      {
        "level": "error",
        "source": "network"
      },
      {
        "level": "error",
        "source": "network"
      },
      {
        "level": "error",
        "source": "network"
      },
      {
        "level": "error",
        "source": "network"
      }
    ],
    "has_text": false
  },
  "dialogs": [],
  "dom": {
    "attribute_names": [
      "alt",
      "aria-checked",
      "aria-controls",
      "aria-expanded",
      "aria-haspopup",
      "aria-hidden",
      "aria-label",
      "aria-labelledby",
      "aria-level",
      "aria-pressed",
      "aria-required",
      "as",
      "charset",
      "class",
      "content",
      "crossorigin",
      "data-cf-beacon",
      "data-content-hash",
      "data-critical-note",
      "data-note-id",
      "data-original-title",
      "data-state",
      "data-theme",
      "data-title",
      "data-v-008f20bb",
      "data-v-0be0c6e0",
      "data-v-1001b45e",
      "data-v-139631eb",
      "data-v-1861594a",
      "data-v-1a64987d",
      "data-v-2675769d",
      "data-v-2e243fe3",
      "data-v-4c8188ec",
      "data-v-54d0bc10",
      "data-v-550a66d6",
      "data-v-56ce3d83",
      "data-v-632d569f",
      "data-v-66a04bf5",
      "data-v-7b1a402e",
      "data-v-824164cc",
      "data-v-837fc5ac",
      "data-v-880fe7b9",
      "data-v-8984e4bb",
      "data-v-92527394",
      "data-v-9ac29198",
      "data-v-9c667741",
      "data-v-9f9dbbcf",
      "data-v-aa715245",
      "data-v-acc63c44",
      "data-v-addb90de",
      "data-v-app",
      "data-v-b3789285",
      "data-v-c2406232",
      "data-v-ce784823",
      "data-v-d2763932",
      "data-v-d34feb31",
      "data-v-d4c34bc2",
      "data-v-ded7e740",
      "data-v-e371fa48",
      "data-v-ec50227c",
      "data-v-f3c3beff",
      "defer",
      "dir",
      "for",
      "href",
      "id",
      "integrity",
      "lang",
      "name",
      "property",
      "rel",
      "role",
      "sizes",
      "src",
      "style",
      "tabindex",
      "target",
      "title",
      "type",
      "value"
    ],
    "elements_by_name": {
      "a": 2021,
      "aside": 1,
      "body": 1,
      "br": 1,
      "button": 67,
      "code": 3,
      "div": 329,
      "footer": 2,
      "h1": 1,
      "h2": 14,
      "h3": 34,
      "head": 1,
      "header": 1,
      "html": 1,
      "img": 1,
      "kbd": 2,
      "label": 2,
      "li": 1018,
      "link": 44,
      "main": 1,
      "meta": 28,
      "nav": 4,
      "p": 66,
      "script": 8,
      "section": 4,
      "span": 729,
      "strong": 238,
      "title": 1,
      "ul": 50
    },
    "text_nodes": 3397,
    "total_nodes": 8605,
    "truncated": false
  },
  "dropped_events": 0,
  "frame_origins": [
    "https://fmhy.net"
  ],
  "network": {
    "request_count": 0,
    "requests": []
  },
  "origin": "https://fmhy.net/video",
  "resources": [
    {
      "mime_type": "image/vnd.microsoft.icon",
      "type": "Image",
      "url": "https://fmhy.net/fmhy.ico"
    },
    {
      "mime_type": "image/svg+xml",
      "type": "Image",
      "url": "data:image/svg+xml;utf8,%3Csvg viewBox='0 0 32 32' display='inline-block' vertical-align='middle' width='1.2em' height='1.2em' xmlns='http://www.w3.org/2000/svg' %3E%3Cpath fill='currentColor' d='M18.234 14.162L26.977 4h-2.072l-7.591 8.824L11.25 4H4.258l9.169 13.343L4.258 28H6.33l8.016-9.318L20.75 28h6.993zm-2.837 3.299l-.93-1.329L7.078 5.56h3.182l5.964 8.532l.93 1.329l7.753 11.09h-3.182z'/%3E%3C/svg%3E"
    },
    {
      "mime_type": "image/svg+xml",
      "type": "Image",
      "url": "data:image/svg+xml;utf8,%3Csvg viewBox='0 0 36 36' display='inline-block' vertical-align='middle' width='1.2em' height='1.2em' xmlns='http://www.w3.org/2000/svg' %3E%3Cpath fill='%233b88c3' d='M36 32a4 4 0 0 1-4 4H4a4 4 0 0 1-4-4V4a4 4 0 0 1 4-4h28a4 4 0 0 1 4 4z'/%3E%3Cpath fill='%23fff' d='M30.2 10L23 4v4h-8C9.477 8 5 12.477 5 18c0 1.414.297 2.758.827 3.978l3.3-2.75A6 6 0 0 1 15 12h8v4zm-.026 4.023l-3.301 2.75q.126.595.127 1.227a6 6 0 0 1-6 6h-8v-4l-7.2 6l7.2 6v-4h8c5.522 0 10-4.478 10-10a10 10 0 0 0-.826-3.977'/%3E%3C/svg%3E"
    },
    {
      "mime_type": "image/svg+xml",
      "type": "Image",
      "url": "data:image/svg+xml;utf8,%3Csvg viewBox='0 0 36 36' display='inline-block' vertical-align='middle' width='1.2em' height='1.2em' xmlns='http://www.w3.org/2000/svg' %3E%3Cpath fill='%235dadec' d='M34.209.206L11.791 2.793C10.806 2.907 10 3.811 10 4.803v18.782A7.9 7.9 0 0 0 7 23c-3.865 0-7 2.685-7 6s3.135 6 7 6s7-2.686 7-6V10.539l18-2.077v13.124A7.9 7.9 0 0 0 29 21c-3.865 0-7 2.685-7 6s3.135 6 7 6s7-2.686 7-6V1.803c0-.992-.806-1.71-1.791-1.597'/%3E%3C/svg%3E"
    },
    {
      "mime_type": "image/svg+xml",
      "type": "Image",
      "url": "data:image/svg+xml;utf8,%3Csvg viewBox='0 0 36 36' display='inline-block' vertical-align='middle' width='1.2em' height='1.2em' xmlns='http://www.w3.org/2000/svg' %3E%3Cpath fill='%2366757f' d='M4 5s0-1 1-1h6s1 0 1 1v2H4z'/%3E%3Cpath fill='%2331373d' d='M0 10s0-4 4-4h28s4 0 4 4v18s0 4-4 4H4s-4 0-4-4z'/%3E%3Ccircle cx='21' cy='19' r='10' fill='%23ccd6dd'/%3E%3Ccircle cx='21' cy='19' r='8' fill='%2331373d'/%3E%3Ccircle cx='21' cy='19' r='5' fill='%233b88c3'/%3E%3Ccircle cx='32.5' cy='9.5' r='1.5' fill='%23fff'/%3E%3Cpath fill='%23f5f8fa' d='M12 9.5a1.5 1.5 0 0 1-1.5 1.5h-5a1.5 1.5 0 1 1 0-3h5A1.5 1.5 0 0 1 12 9.5'/%3E%3C/svg%3E"
    },
    {
      "mime_type": "application/javascript",
      "type": "Script",
      "url": "https://fmhy.net/assets/chunks/theme.C07djTIU.js"
    },
    {
      "mime_type": "image/svg+xml",
      "type": "Image",
      "url": "data:image/svg+xml;utf8,%3Csvg viewBox='0 0 36 36' display='inline-block' vertical-align='middle' width='1.2em' height='1.2em' xmlns='http://www.w3.org/2000/svg' %3E%3Cpath fill='%2331373d' d='M36 25s0 4-4 4H4s-4 0-4-4V10c0-4 4-4 4-4h28s4 0 4 4z'/%3E%3Cpath fill='%23ccd6dd' d='M32 12h-6s-1 0-1 1v8s0 1 1 1h6c1 0 2-2 2-5s-1-5-2-5'/%3E%3Cpath d='M29.894 12H26s-1 0-1 1v1a3 3 0 0 1 0 6v1s0 1 1 1h3.895A6.97 6.97 0 0 0 32 17a6.98 6.98 0 0 0-2.106-5'/%3E%3Cpath fill='%2366757f' d='M28 17a3 3 0 0 0-3-3v6a3 3 0 0 0 3-3'/%3E%3Cpath fill='%23ccd6dd' d='M4 12h6s1 0 1 1v8s0 1-1 1H4c-1 0-2-2-2-5s1-5 2-5'/%3E%3Cpath d='M11 20a3 3 0 1 1 0-6v-1c0-1-1-1-1-1H6.106C4.808 13.271 4 15.04 4 17s.808 3.729 2.106 5H10c1 0 1-1 1-1z'/%3E%3Cpath fill='%2366757f' d='M8 17a3 3 0 0 0 3 3v-6a3 3 0 0 0-3 3'/%3E%3Cpath fill='%2388c9f9' d='M13 14s0-1 1-1h8s1 0 1 1v6s0 1-1 1h-8s-1 0-1-1z'/%3E%3Cpath d='M34 26a1 1 0 0 1-1 1H3a1 1 0 1 1 0-2h30a1 1 0 0 1 1 1'/%3E%3C/svg%3E"
    },
    {
      "mime_type": "application/javascript",
      "type": "Script",
      "url": "https://fmhy.net/assets/video.md.CloH_SBC.lean.js"
    },
    {
      "mime_type": "image/svg+xml",
      "type": "Image",
      "url": "data:image/svg+xml;utf8,%3Csvg viewBox='0 0 36 36' display='inline-block' vertical-align='middle' width='1.2em' height='1.2em' xmlns='http://www.w3.org/2000/svg' %3E%3Cpath fill='%2367757f' d='M35 20c0 2.209-1.791 2-4 2H5c-2.209 0-4 .209-4-2L3 8c.125-1.917 1.791-4 4-4h22c2.209 0 3.791 2.208 4 4z'/%3E%3Cpath fill='%23ccd6dd' d='M28 13a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z'/%3E%3Cpath fill='%23e1e8ed' d='M30 17a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h20a2 2 0 0 1 2 2z'/%3E%3Cpath fill='%23f5f8fa' d='M32 21a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h24a2 2 0 0 1 2 2z'/%3E%3Cpath fill='%239aaab4' d='M35 31a4 4 0 0 1-4 4H5a4 4 0 0 1-4-4V20a4 4 0 0 1 4-4h26a4 4 0 0 1 4 4z'/%3E%3Cpath fill='%23fcab40' d='M22 1h-5a2 2 0 0 0-2 2v1h4a2 2 0 0 1 2 2h1a2 2 0 0 0 2-2V3a2 2 0 0 0-2-2'/%3E%3Cpath fill='%235dadec' d='M18 5h-5a2 2 0 0 0-2 2v1h4a2 2 0 0 1 2 2h1a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2'/%3E%3Cpath fill='%23e75a70' d='M16 12a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-1a2 2 0 0 1 2-2h5a2 2 0 0 1 2 2z'/%3E%3Cpath fill='%2367757f' d='M25 28a2 2 0 0 1-2 2H13a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2zm-11-4'/%3E%3Cpath fill='%23e1e8ed' d='M23 27a1 1 0 0 1-1 1h-8a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1z'/%3E%3C/svg%3E"
    },
    {
      "mime_type": "image/svg+xml",
      "type": "Image",
      "url": "data:image/svg+xml;utf8,%3Csvg viewBox='0 0 36 36' display='inline-block' vertical-align='middle' width='1.2em' height='1.2em' xmlns='http://www.w3.org/2000/svg' %3E%3Cpath fill='%23ffac33' d='M28.068 31.355c-2.229 0-8.468.785-10.068 1.832c-1.601-1.047-7.84-1.832-10.069-1.832c-2.564 0-1.161 1.039-1.161 2.322S5.367 36 7.931 36c2.229 0 8.468-.785 10.069-1.832C19.601 35.215 25.84 36 28.068 36c2.565 0 1.161-1.04 1.161-2.322s1.405-2.323-1.161-2.323'/%3E%3Cpath fill='%23292f33' d='M31.73 15.866c-1.25-2.499-3.152-4.995-4.942-6.723C24.337 3.711 20.759 0 18 0s-6.337 3.71-8.788 9.143c-1.791 1.729-3.693 4.224-4.943 6.724c-2.438 4.876-3.116 11.426-2.078 11.944c.873.437 2.324-1.552 4.208-5.082C6.667 33.604 13.446 33.678 18 33.678c4.553 0 11.333-.073 11.601-10.947c1.884 3.528 3.335 5.517 4.207 5.08c1.038-.519.361-7.069-2.078-11.945'/%3E%3Cpath fill='%23f5f8fa' d='M21.675 6.943c-.85.607-2.172 1.186-3.675 1.186s-2.825-.578-3.675-1.185c-3.302 2.137-5.615 7.06-5.615 12.798c0 7.695 4.159 13.936 9.29 13.936c5.132 0 9.291-6.24 9.291-13.936c0-5.738-2.313-10.662-5.616-12.799'/%3E%3Cpath fill='%23ffac33' d='M28.452 6h-5.808C18.797 6 18 5.22 18 4.257c0-.962-.364-1.742 3.483-1.742C27.291 2.516 29.613 6 28.452 6'/%3E%3Cpath fill='%23f5f8fa' d='M16.839 3.483a1.161 1.161 0 1 1-2.323.001a1.161 1.161 0 0 1 2.323-.001'/%3E%3C/svg%3E"
    },
    {
      "mime_type": "image/svg+xml",
      "type": "Image",
      "url": "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' stroke='currentColor' stroke-linecap='round' stroke-linejoin='round' stroke-width='2' viewBox='0 0 24 24'%3E%3Cpath d='m9 18 6-6-6-6'/%3E%3C/svg%3E"
    },
    {
      "mime_type": "text/css",
      "type": "Stylesheet",
      "url": "https://fmhy.net/vp-icons.css"
    },
    {
      "mime_type": "image/svg+xml",
      "type": "Image",
      "url": "data:image/svg+xml;utf8,%3Csvg viewBox='0 0 36 36' display='inline-block' vertical-align='middle' width='1.2em' height='1.2em' xmlns='http://www.w3.org/2000/svg' %3E%3Cpath fill='%2355acee' d='M35.782 24.518a1.7 1.7 0 0 0-.821-1.016c-.802-.436-1.879-.116-2.316.683a13.98 13.98 0 0 1-8.372 6.757a14.1 14.1 0 0 1-10.698-1.144a10.83 10.83 0 0 1-5.242-6.493c-.74-2.514-.495-5.016.552-7.033a9.74 9.74 0 0 0 .164 4.908a9.7 9.7 0 0 0 4.701 5.823a11.84 11.84 0 0 0 8.979.961a11.72 11.72 0 0 0 7.026-5.672a14.22 14.22 0 0 0 1.165-10.898a14.23 14.23 0 0 0-6.883-8.529a17.54 17.54 0 0 0-13.299-1.419A17.36 17.36 0 0 0 .332 9.843a1.71 1.71 0 0 0 .681 2.317c.804.439 1.884.117 2.319-.682a13.96 13.96 0 0 1 8.371-6.755a14.12 14.12 0 0 1 10.699 1.142a10.83 10.83 0 0 1 5.239 6.495c.741 2.514.496 5.017-.552 7.033a9.75 9.75 0 0 0-.162-4.911a9.73 9.73 0 0 0-4.702-5.824a11.86 11.86 0 0 0-8.98-.959A11.72 11.72 0 0 0 6.22 13.37a14.22 14.22 0 0 0-1.165 10.897a14.22 14.22 0 0 0 6.883 8.529a17.5 17.5 0 0 0 8.341 2.141c1.669 0 3.337-.242 4.958-.72a17.35 17.35 0 0 0 10.406-8.399c.219-.399.269-.862.139-1.3M16.784 14.002c.373-.11.758-.166 1.143-.166a4.06 4.06 0 0 1 3.875 2.901a4.05 4.05 0 0 1-3.879 5.186a4.06 4.06 0 0 1-3.875-2.902a4.047 4.047 0 0 1 2.736-5.019'/%3E%3C/svg%3E"
    },
    {
      "mime_type": "image/svg+xml",
      "type": "Image",
      "url": "data:image/svg+xml;utf8,%3Csvg viewBox='0 0 24 24' display='inline-block' vertical-align='middle' width='1.2em' height='1.2em' xmlns='http://www.w3.org/2000/svg' %3E%3Cpath fill='currentColor' d='M12 21.82v-1.46A8.36 8.36 0 0 0 20.36 12A8.36 8.36 0 0 0 12 3.64V2.18A9.83 9.83 0 0 1 21.82 12A9.83 9.83 0 0 1 12 21.82m0-5.09A4.74 4.74 0 0 0 16.73 12A4.74 4.74 0 0 0 12 7.27V5.82A6.17 6.17 0 0 1 18.18 12A6.17 6.17 0 0 1 12 18.18zm0-7.27A2.54 2.54 0 0 1 14.55 12A2.54 2.54 0 0 1 12 14.54zM0 12a12 12 0 0 0 12 12a12 12 0 0 0 12-12A12 12 0 0 0 12 0A12 12 0 0 0 0 12'/%3E%3C/svg%3E"
    },
    {
      "mime_type": "image/svg+xml",
      "type": "Image",
      "url": "data:image/svg+xml;utf8,%3Csvg viewBox='0 0 36 36' display='inline-block' vertical-align='middle' width='1.2em' height='1.2em' xmlns='http://www.w3.org/2000/svg' %3E%3Ccircle cx='18' cy='18' r='18' fill='%2388c9f9'/%3E%3Cpath fill='%235c913b' d='M2.812 25.375c-.062-1-.062-1.187-.062-2.375s.562-1 1.125-1.562s.438-.625 1.375-1.241s.438-1.321.375-1.696s-.625-.063-1.563.061s-.624-.312-1.187-.562s-.812-.625-1.188-1.75s-.438-1.438-.312-2.375s.563-.063.625.937s.938.625.938 1.25s1.25 1.312 1.562 1.5s1.188-.938 1.5-1.25s.688-.75.812-1s1.688-.438 2-.438s1.062.938 1.062 1.375s.375 1.625.688 2.312s1 .812 1.625 1.312s.938.062.938.062s-.25-1.062-.25-1.938s.75-1.625.75-1.625s1.188.875 1.25 1.125s1 1.125 1.062 1.562s.562 1 1.483 1.125s.267-1.062.579-1.875s.75-.938 1.312-1.062s1-.625 1.375-1.125s1.062-1.188 1-1.75s-.25-.938-.5-1.625s.75-.938 1.188-1.75s0 0 1-.25s.562-.25.75-.625s.312-.75.125-1.438s-.875 0-1.562 0S22.938 7.75 23 7s.938-.562 1.562-.625s.812.812 1 1s2.125-1.25 2.625-1.938s-.437-.499-.187-.789s-1.5-.349-2.188-.46s-2.437-.188-3.124-.612s-3.312-.104-4 .237s-1.125-.029-1.438-.5s-1.625-.235-2-.5s-.75.437-1.25.625s-.688.25-1.312-.125s.187-.813-.688-1.125c-.586-.209-1.288-.087-2.38-.111C3.902 5.092 0 11.087 0 18c0 3.42.971 6.605 2.627 9.327c.308-.518.231-1.217.185-1.952m14.5-1.187c.438.062 1.688 0 .688-.812s-1.562-.188-1.438-1.125s-.625-.938-.625-.938c0 .688-.5 1.438 0 2.125s.938.687 1.375.75'/%3E%3Cpath fill='%235c913b' d='M23.688 13.75c-1-.812-.25-.562-.125-1.5s-.625-.938-.625-.938c0 .688-.5 1.438 0 2.125s-1 1.25-.562 1.312s2.312-.187 1.312-.999m-3.88 9.75c.62.688.38 0 1.192-.312s-.688-1-1.188-1.375s-.997-.389-1.434.438c-.496.937.81.561 1.43 1.249m7.317 1.25c-.312-.375-1-.562-1.75-.545s-.688-.83-1.438-.768s-1.286-.504-1.625-.679c-.737-.38-.25.491 0 1.446s1.188.232 2.062.732s.938-.188 1.75.062s1.125.812 1.904.75s-.59-.623-.903-.998M25.5 27.5c-.312-.625-1.226-1.188-1.601-1.505s-.962-.424-1.462-.24s-.812 0-1.062-.495s-.688-.322-1.062-.26s-1.875.688-2.75 1.125s-1.273.817-1.847 1.375c-.898.874-.403.312 0 .875s-.442 2.312-.504 3.312s1.602-.312 2.227-.438s.441-.5.941-.875s.825-.463 1.374.037s1.268.963 1.268 1.525s1.979 1.5 2.729 1.125s1.188-1.125 1.875-1.75s.438-1.812.625-2.562s-.439-.624-.751-1.249'/%3E%3C/svg%3E"
    },
    {
      "mime_type": "image/svg+xml",
      "type": "Image",
      "url": "data:image/svg+xml;utf8,%3Csvg viewBox='0 0 24 24' display='inline-block' vertical-align='middle' width='1.2em' height='1.2em' xmlns='http://www.w3.org/2000/svg' %3E%3Cg fill='none' stroke='currentColor' stroke-linecap='round' stroke-linejoin='round' stroke-width='2'%3E%3Cpath d='m22 7l-8.991 5.727a2 2 0 0 1-2.009 0L2 7'/%3E%3Crect width='20' height='16' x='2' y='4' rx='2'/%3E%3C/g%3E%3C/svg%3E"
    },
    {
      "mime_type": "image/svg+xml",
      "type": "Image",
      "url": "data:image/svg+xml;utf8,%3Csvg viewBox='0 0 256 256' display='inline-block' vertical-align='middle' width='1.2em' height='1.2em' xmlns='http://www.w3.org/2000/svg' %3E%3Cg fill='currentColor'%3E%3Cpath d='M224 127.17a96.5 96.5 0 0 1-2.39 22.18a24 24 0 0 1-23.4 18.65H152a24 24 0 0 0-24 24a24 24 0 0 1-32 22.61c-37.27-13.17-64-44.8-64-86.61a96 96 0 0 1 95-96c52.84-.53 96.55 42.35 97 95.17' opacity='.2'/%3E%3Cpath d='M200.77 53.89A103.27 103.27 0 0 0 128 24h-1.07A104 104 0 0 0 24 128c0 43 26.58 79.06 69.36 94.17A32 32 0 0 0 136 192a16 16 0 0 1 16-16h46.21a31.81 31.81 0 0 0 31.2-24.88a104.4 104.4 0 0 0 2.59-24a103.28 103.28 0 0 0-31.23-73.23m13 93.71a15.89 15.89 0 0 1-15.56 12.4H152a32 32 0 0 0-32 32a16 16 0 0 1-21.31 15.07C62.49 194.3 40 164 40 128a88 88 0 0 1 87.09-88h.9a88.35 88.35 0 0 1 88 87.25a89 89 0 0 1-2.18 20.35ZM140 76a12 12 0 1 1-12-12a12 12 0 0 1 12 12m-44 24a12 12 0 1 1-12-12a12 12 0 0 1 12 12m0 56a12 12 0 1 1-12-12a12 12 0 0 1 12 12m88-56a12 12 0 1 1-12-12a12 12 0 0 1 12 12'/%3E%3C/g%3E%3C/svg%3E"
    },
    {
      "mime_type": "image/svg+xml",
      "type": "Image",
      "url": "data:image/svg+xml;utf8,%3Csvg viewBox='0 0 32 32' display='inline-block' vertical-align='middle' width='1.2em' height='1.2em' xmlns='http://www.w3.org/2000/svg' %3E%3Cpath fill='currentColor' fill-rule='evenodd' d='M16 2a14 14 0 0 0-4.43 27.28c.7.13 1-.3 1-.67v-2.38c-3.89.84-4.71-1.88-4.71-1.88a3.7 3.7 0 0 0-1.62-2.05c-1.27-.86.1-.85.1-.85a2.94 2.94 0 0 1 2.14 1.45a3 3 0 0 0 4.08 1.16a2.93 2.93 0 0 1 .88-1.87c-3.1-.36-6.37-1.56-6.37-6.92a5.4 5.4 0 0 1 1.44-3.76a5 5 0 0 1 .14-3.7s1.17-.38 3.85 1.43a13.3 13.3 0 0 1 7 0c2.67-1.81 3.84-1.43 3.84-1.43a5 5 0 0 1 .14 3.7a5.4 5.4 0 0 1 1.44 3.76c0 5.38-3.27 6.56-6.39 6.91a3.33 3.33 0 0 1 .95 2.59v3.84c0 .46.25.81 1 .67A14 14 0 0 0 16 2'/%3E%3C/svg%3E"
    },
    {
      "mime_type": "image/svg+xml",
      "type": "Image",
      "url": "data:image/svg+xml;utf8,%3Csvg viewBox='0 0 36 36' display='inline-block' vertical-align='middle' width='1.2em' height='1.2em' xmlns='http://www.w3.org/2000/svg' %3E%3Cpath fill='%23ffac33' d='M28.84 17.638c-.987 1.044-1.633 3.067-1.438 4.493l.892 6.441c.197 1.427-.701 2.087-1.996 1.469l-5.851-2.796c-1.295-.62-3.408-.611-4.7.018l-5.826 2.842c-1.291.629-2.193-.026-2.007-1.452l.843-6.449c.186-1.427-.475-3.444-1.47-4.481l-4.494-4.688c-.996-1.037-.655-2.102.755-2.365l6.37-1.188c1.41-.263 3.116-1.518 3.793-2.789L16.762.956c.675-1.271 1.789-1.274 2.473-.009L22.33 6.66c.686 1.265 2.4 2.507 3.814 2.758l6.378 1.141c1.412.252 1.761 1.314.774 2.359z'/%3E%3Cpath fill='%23ffd983' d='M9.783 2.181c1.023 1.413 2.446 4.917 1.717 5.447c-.728.531-3.607-1.91-4.63-3.323s-.935-2.668-.131-3.254c.804-.587 2.02-.282 3.044 1.13m19.348 2.124C28.109 5.718 25.23 8.16 24.5 7.627c-.729-.53.695-4.033 1.719-5.445C27.242.768 28.457.463 29.262 1.051c.803.586.89 1.841-.131 3.254M16.625 33.291c-.001-1.746.898-5.421 1.801-5.421c.897 0 1.798 3.675 1.797 5.42c0 1.747-.804 2.712-1.8 2.71c-.994.002-1.798-.962-1.798-2.709m16.179-9.262c-1.655-.539-4.858-2.533-4.579-3.395c.277-.858 4.037-.581 5
```

## A recording of its traffic

capture/original.har holds 98 request(s) and the answers the site gave while we watched: a stand-in backend built from it (web_standin_build) answers your front end the way the original did.
