// Validate package.json files
const fs=require("fs");
const { execSync }=require("child_process");
const files = process.argv.length>2
  ? process.argv.slice(2)
  : execSync(`git ls-files "**/package.json"`, {encoding:"utf8"}).split("\\n").filter(Boolean);
let ok=true;
for(const f of files){
  try{ JSON.parse(fs.readFileSync(f,"utf8")); }
  catch(e){ console.error(`\\n[JSON ERROR] ${f}\\n${e.message}`); ok=false; }
}
if(!ok) process.exit(1);
console.log(`[OK] Validated ${files.length} JSON file(s).`);
