const path=require("path");
const Module=require("module"),orig=Module._load,fs=require("fs");
const noop=()=>({dispose(){}});
const vs={workspace:{isTrusted:true,getConfiguration:()=>({get:k=>k==="javaHome"?(process.env.JIB_JAVA_HOME||""):undefined})},extensions:{},window:{showWarningMessage:async()=>"I understand"},commands:{},EventEmitter:class{event(){}},TreeItem:class{},ThemeIcon:class{},ThemeColor:class{},TreeItemCollapsibleState:{},StatusBarAlignment:{}};
Module._load=function(r,...a){ return r==="vscode"?vs:orig.call(this,r,...a); };
const ext=require(path.resolve(__dirname,"..","extension.js"))._test;
const ctx={globalState:{get:()=>true,update:async()=>{}}};
const R=path.resolve(__dirname,"..","..","data-qa")+path.sep;
const secs=a=>{const o={};let k="",b=[];a.split("\n").forEach(l=>{const m=/^## (.*)/.exec(l);if(m){if(k)o[k]=b.join("\n").trim();k=m[1].trim();b=[];}else b.push(l);});if(k)o[k]=b.join("\n").trim();return o;};
const blocks=(t,l)=>[...(t||"").matchAll(/```(\w*)\n([\s\S]*?)```/g)].filter(m=>!l||m[1]===l).map(m=>m[2].replace(/\n$/,""));
const norm=t=>String(t||"").split("\n").filter(l=>!/^[-+| ]+$/.test(l)).map(l=>l.replace(/\|/g," ").replace(/\s+/g," ").trim()).filter(Boolean).join("\n");
(async()=>{ let ok=0,bad=0,skipped=0; const hasJava=!!(await ext.findJava());
 for(const f of ["20-java-coding.txt","21-sql-coding.txt"]){ const lang=f.startsWith("20")?"java":"sql";
  for(const e of fs.readFileSync(R+f,"utf8").split(/^---[ \t]*$\n?/m)){ if(!e.trim()) continue; const q=/^Q: (.*)/m.exec(e)[1]; const a=e.slice(e.search(/^A:/m)+3).split(/^F: /m)[0]; const S=secs(a);
   const setup=lang==="sql"?blocks(S["Sample data"],"sql").join("\n"):""; const exp=(blocks(S["Output"]||S["Result"])[0]||"").trim();
   const code=lang==="sql"?blocks(S["Solution"],"sql").join("\n\n"):(blocks(S["Solution"],"java").pop()||"");
   if(lang==="java"&&!hasJava){ skipped++; continue; }
   const r=await ext.runChallenge(ctx,{lang,code,setup}); const match=r.ok&&norm(r.out)===norm(exp);
   if(match) ok++; else { bad++; console.log("MISMATCH",lang,q,"\n got:",JSON.stringify((r.out||r.note).slice(0,200)),"\n exp:",JSON.stringify(exp.slice(0,200))); } } }
 console.log("challenge solutions: matched",ok,"mismatched",bad,"skipped (no JDK)",skipped); if(bad) process.exit(1); })();
