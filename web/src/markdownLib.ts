import {marked, Tokens} from "marked";
import {emojis} from "./emojis";
import mermaid from "mermaid";
import markedAlert from "marked-alert";
import tidyTreeLayouts from '@mermaid-js/layout-tidy-tree';

mermaid.registerLayoutLoaders(tidyTreeLayouts);

const extEmoji = {
   name: 'emoji',
   level: 'inline',                         // This is an inline-level tokenizer
   start(src: string) {return src.indexOf(':');}, // Hint to Marked.js to stop and check for a match
   tokenizer(src: string, tokens: any[]) {
      const match = /^:(\w+):/.exec(src);
      if (match && emojis[match[1]]) {
         return {                             // Token to generate
            type: 'emoji',                     // Should match "name" above
            raw: match[0],                     // Text to consume from the source
            emoji: match[1]                    // Additional custom properties
         };
      }
   },
   renderer(token: any) {
      return emojis[token.emoji];
   }
};

// [[LinkPage|some link text]] -> <a href=LinkPage>some link text</a>
 
const extWiki = {
   name: 'wikilinks',
   level: 'inline',                               // This is an inline-level tokenizer
   start(src: string) {return src.indexOf('[');}, // Hint to Marked.js to stop and check for a match
   tokenizer(src: string, tokens: any[]) {
      const match = /^\[\[([^\]]+)\]\]/.exec(src);
      if (match) {
         let link = match[1];
         let array = link.split("|");
         let pageName = array[0].trim();
         let linkTitle = array.length > 1 ? array[1].trim() : pageName;
         let ext = "";
         let ix = pageName.lastIndexOf(".");
         if (ix > 0) {
            let ix2 = pageName.indexOf(" ", ix);
            if (ix2 < 0) ext = pageName.substring(ix+1);
         }
         return {                              // Token to generate
            type: 'wikilinks',                 // Should match "name" above
            raw: match[0],                     // Text to consume from the source
            linkTitle, pageName, ext           // Additional custom properties
         };
      }
   },
   renderer(token: any) {
      let pageName = encodeURIComponent(token.pageName);
      let linkTitle = token.linkTitle;
      return `<a href="${pageName}">${linkTitle}</a>`;
   }
};

const extAsync = {
   async: true,
   async walkTokens(token:any) {
      if (token.type === 'code' && token.lang === 'mermaid') {
         await fillMermaidCache(token.text);
         renderOnThemeChange = true;
      }
   }
   
};

let inCol = false;
let checkboxIx = 0;
let isDarkRender = false;
let renderOnThemeChange = false;

function extReset(isDark:boolean) {
   inCol = false;
   checkboxIx = 0;
   isDarkRender = isDark;
   renderOnThemeChange = false;
   mermaid.initialize({
      securityLevel: 'loose',
      theme: isDark ? 'dark' : 'neutral',
   });
}

const extHtml = {
      html(token:Tokens.HTML|Tokens.Tag) {
         let h = token.raw.trim();
         if (h.startsWith("<column")) {
            let res = parseColumn(h);
            if (res.on && !inCol) {
               inCol = true;
               return `<div style="display:flex;gap:${res.gap}px;margin-bottom:1rem"><div style="flex:${res.width};">\n`
            } else if (res.off && inCol) {
               inCol = false;
               return "\n</div></div>\n";
            } else if (inCol) {
               return `</div><div style="flex:${res.width};">\n`
            } else {
               return "";
            }
         }
         return false;
      },
      code(token:Tokens.Code) {
         const {lang, text} = token;
         const cache = isDarkRender ? mermaidCacheDark : mermaidCacheLight;
         return (lang == 'mermaid') ? cache.get(text) || "<pre>missing</pre>" : false;
      }
};

function parseColumn(text:string) {
   // <column on gap=100> <column off> <column> <column width=10>
   let parts = text.substring(7, text.length-1).split(/ +/);
   let res = { on: false, off: false, gap: 50, width: 1 };
   for (let p of parts) {
      if (p == "on") res.on = true;
      if (p == "off") res.off = true;
      if (p.startsWith("gap=")) res.gap = +p.substring(4);
      if (p.startsWith("width=")) res.width = +p.substring(6);
   }
   return res;
}

const mermaidCacheDark = new Map<string, string>();
const mermaidCacheLight = new Map<string, string>();

async function fillMermaidCache(code:string) {
   const id = Math.floor(Math.random() * 100);
   const cache = isDarkRender ? mermaidCacheDark : mermaidCacheLight;
   console.log("fill", isDarkRender);
   try { 
      const res = await mermaid.render(`mermaid-${id}`, code);
      let svg = res.svg;
      console.log(svg);
      if (svg.indexOf('class="messageText"') >= 0) {
         const color = isDarkRender ? "#120e08" : "#fcfcfc";
         svg = svg.replace(
            '</defs>', 
            '</defs><defs><filter x="0" y="0" width="1" height="1" id="solid"><feFlood flood-color="' + color + '" result="bg" /><feMerge><feMergeNode in="bg"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>'
         ); 
         svg = svg.replaceAll('class="messageText"', 'class="messageText" filter="url(#solid)"');
         svg = svg.replaceAll('class="loopText"', 'class="loopText" filter="url(#solid)"');
      }
      cache.set(code, `<pre id="mermaid-${id}" class="mermaid" data-processed="true">${svg}</pre>`);
   } catch (r) {
      cache.set(code, `<pre id="mermaid-${id}" class="mermaid" data-processed="true">${r}</pre>`);
   }
}

export function initMarkdownLib() {
   marked.use({
      gfm: true,
      breaks: false
   });
   marked.use( { extensions: [ extEmoji, extWiki ]});
   marked.use(extAsync);
   marked.use( { renderer: extHtml });
   marked.use(markedAlert());
}

export async function markedParse(text:string, isDark:boolean, footer?:string) {
   extReset(isDark);
   if (footer) text += footer;
   const resp = marked.parse(text);
   if (typeof resp == "string") {
      return { html: resp, renderOnThemeChange };
   } else {
      const html = await resp;
      return { html , renderOnThemeChange };
   }
}
