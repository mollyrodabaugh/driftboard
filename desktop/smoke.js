const {app,BrowserWindow}=require('electron');
app.on('browser-window-created',(_,w)=>{w.webContents.on('did-finish-load',async()=>{
  await new Promise(r=>setTimeout(r,1500));
  const r=await w.webContents.executeJavaScript("JSON.stringify({files:S.files.length,ids:S.files.map(f=>f.id).join(),active:S.active,native:!!window.driftNative,origin:location.origin,home:document.body.className})");
  console.log('SMOKE',r,'LIB',await w.webContents.executeJavaScript('driftNative.getLibrary()'),'NATIVECLS',await w.webContents.executeJavaScript("document.body.classList.contains('native')"));
  // PDF export path
  const ok=await w.webContents.executeJavaScript("pdfHtml([{w:200,h:100,svg:'<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"200\" height=\"100\"><rect width=\"200\" height=\"100\" fill=\"red\"/></svg>'}]).length");
  console.log('PDFHTML',ok);app.quit()})});
require('./main.js');
