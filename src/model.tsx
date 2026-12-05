import {choices,metric,markdown} from "./types";
import type {Inputs,Model} from "./types";
const users=JSON.stringify([{id:1,name:"Asha"},{id:2,name:"Noah"},{id:3,name:"Lee"},{id:null,name:"Unlinked"}],null,2);
const orders=JSON.stringify([{id:101,user_id:1,total:70},{id:102,user_id:1,total:35},{id:103,user_id:null,total:8},{id:104,user_id:99,total:20}],null,2);
const salaries=JSON.stringify([{name:"Asha",department:"Eng",salary:110},{name:"Noah",department:"Eng",salary:100},{name:"Lee",department:"Eng",salary:100},{name:"Kai",department:"Sales",salary:88}],null,2);
type Key=string|number|null;
type User={id:Key;name:string};
type Order={id:Key;user_id:Key;total:number};
type Pay={name:string;department:string;salary:number};
const puzzles=[
 ["Keep every user even if there are no orders.","LEFT JOIN","INNER JOIN","A left join retains unmatched users by filling right-side columns with NULL."],
 ["Return unmatched users only.","LEFT ANTI JOIN","RIGHT JOIN","A left anti join retains left rows without a match."],
 ["Return every order and matched users if available.","RIGHT JOIN","LEFT JOIN","The right-side order rows are preserved."],
 ["Preserve all unmatched rows from either side.","FULL OUTER JOIN","INNER JOIN","A full outer join keeps both sets of unmatched rows."],
 ["Use a different consecutive number for every member of a salary group.","ROW_NUMBER","RANK","ROW_NUMBER assigns each row its own sequence index."],
 ["Produce ranks 1, 2, 2, 4 across ties.","RANK","DENSE_RANK","RANK leaves gaps after tied rows."],
 ["Produce ranks 1, 2, 2, 3 across ties.","DENSE_RANK","RANK","DENSE_RANK has no gaps between distinct ordering values."],
 ["Compare a row with its preceding row in salary order.","LAG","LEAD","LAG accesses a preceding row in the window."],
 ["Compare a row with its succeeding row in salary order.","LEAD","LAG","LEAD accesses a later row in the window."],
 ["Restart ranking independently for each department.","PARTITION BY","GROUP BY","PARTITION BY keeps row detail and starts a fresh window per group."],
 ["Compute running totals per row with a unique ordered key.","ROWS UNBOUNDED PRECEDING","GROUP BY","An explicit ROWS frame makes row-by-row accumulation clear."],
 ["Test if a regular equality join matches two NULL keys.","They do not match","They match","SQL equality with NULL produces unknown rather than true."],
 ["Predict output for two users and three orders with the same join key.","Six matched rows","Three matched rows","Each matching user-order pair appears."],
 ["Keep unmatched users while restricting which orders can match.","Filter in ON","Filter right table in WHERE","An ON predicate restricts matching and still allows a NULL-padded unmatched row."],
 ["Count matched orders without counting NULL-padded rows.","COUNT(order.id)","COUNT(*)","COUNT(column) skips NULL values."]
];
function parse<T>(value:string):T[]{const parsed:unknown=JSON.parse(value);if(!Array.isArray(parsed)||parsed.length>50||parsed.some(row=>!row||typeof row!=="object"))throw Error("Enter up to 50 object rows.");return parsed as T[];}
const key=(value:unknown)=>value===null||typeof value==="number"&&Number.isFinite(value)||typeof value==="string";
const label=(x:Key|undefined)=>x??"NULL";
function Quiz({inputs,update}:{inputs:Inputs;update:(next:Inputs)=>void}){
 if(inputs.mode!=="Puzzles")return null;
 const i=Number(inputs.quiz)%puzzles.length,[q,a,b,why]=puzzles[i],answers=JSON.parse(inputs.answers) as Record<string,string>;
 return <section className="bench-label"><h3>{i+1}. {q}</h3><div className="tool-actions">{[a,b].sort().map(option=><button type="button" className="button-outline" key={option} onClick={()=>update({...inputs,answers:JSON.stringify({...answers,[i]:option})})}>{option}</button>)}<button type="button" className="button-outline" onClick={()=>update({...inputs,quiz:String((i+1)%puzzles.length)})}>Next puzzle</button></div>{answers[i]&&<p>{answers[i]===a?"Correct. ":"Correct answer: "+a+". "}{why}</p>}</section>;
}
const modes=["INNER JOIN","LEFT JOIN","RIGHT JOIN","FULL OUTER JOIN","LEFT ANTI JOIN"];
export const model:Model={initial:{mode:"Joins",join:"LEFT JOIN",left:users,right:orders,pay:salaries,quiz:"0",answers:"{}"},autoSave:true,extra:Quiz,
 fields:[{key:"mode",label:"Playground",kind:"select",options:choices(["Joins","Window functions","Puzzles"])},{key:"join",label:"Join type",kind:"select",options:choices(modes)},{key:"left",label:"Users JSON",kind:"area",rows:7},{key:"right",label:"Orders JSON",kind:"area",rows:7},{key:"pay",label:"Department salary JSON",kind:"area",rows:7}],
 run(v){
  if(v.mode==="Puzzles"){
   const answers=JSON.parse(v.answers) as Record<string,string>;
   return {metrics:[metric("Original puzzles",puzzles.length),metric("Correct",puzzles.filter((p,i)=>answers[i]===p[1]).length)]};
  }
  if(v.mode==="Window functions"){
   const departments=new Map<string,Pay[]>();
   for(const pay of parse<Pay>(v.pay)){if(typeof pay.name!=="string"||typeof pay.department!=="string"||!Number.isFinite(pay.salary))throw Error("Each salary row needs name, department, and numeric salary.");departments.set(pay.department,[...(departments.get(pay.department)??[]),pay]);}
   const rows:(string|number)[][]=[];
   for(const [name,data] of departments){
    data.sort((a,b)=>b.salary-a.salary||a.name.localeCompare(b.name));
    let sum=0,dense=0,rank=0;
    data.forEach((x,i)=>{if(i===0||x.salary!==data[i-1].salary){rank=i+1;dense++;}sum+=x.salary;rows.push([name,x.name,x.salary,i+1,rank,dense,label(data[i-1]?.salary),label(data[i+1]?.salary),sum]);});
   }
   const headers=["Department","Employee","Salary","ROW_NUMBER","RANK","DENSE_RANK","LAG","LEAD","Running SUM"];
   return {metrics:[metric("Partitions",departments.size),metric("Rows",rows.length)],table:{headers,rows},text:markdown(rows,headers),caption:"Tied salaries share ranks. The row sequence breaks ties by name, and running sum uses a ROWS frame."};
  }
  const left=parse<User>(v.left),right=parse<Order>(v.right);
  if(left.some(x=>!key(x.id)||typeof x.name!=="string")||right.some(x=>!key(x.id)||!key(x.user_id)||!Number.isFinite(x.total)))throw Error("Check user, order, and join key fields.");
  const pairs:[number,number][]=[],matched=new Set<number>(),rows:(string|number)[][]=[];
  const add=(u:User|undefined,o:Order|undefined)=>rows.push([label(u?.id),u?.name??"NULL",label(o?.id),label(o?.user_id),label(o?.total)]);
  left.forEach((u,i)=>{
   const hits=right.flatMap((o,j)=>u.id!==null&&o.user_id!==null&&u.id===o.user_id?[j]:[]);
   for(const j of hits){pairs.push([i,j]);matched.add(j);if(v.join!=="LEFT ANTI JOIN")add(u,right[j]);}
   if(!hits.length&&["LEFT JOIN","FULL OUTER JOIN","LEFT ANTI JOIN"].includes(v.join))add(u,undefined);
  });
  if(["RIGHT JOIN","FULL OUTER JOIN"].includes(v.join))right.forEach((o,j)=>{if(!matched.has(j))add(undefined,o);});
  const headers=["User ID","User","Order ID","Order user ID","Total"];
  return {metrics:[metric("Joined rows",rows.length),metric("Equal key pairs",pairs.length)],view:<><svg className="bench-chart" viewBox="0 0 480 126" aria-label={v.join+" Venn diagram"} role="img"><defs><clipPath id="join-left-circle"><circle cx="205" cy="64" r="50"/></clipPath></defs><circle cx="205" cy="64" r="50" fill={["LEFT JOIN","LEFT ANTI JOIN","FULL OUTER JOIN"].includes(v.join)?"var(--accent)":"var(--bg-elevated)"} stroke="var(--border)"/><circle cx="275" cy="64" r="50" fill={["RIGHT JOIN","FULL OUTER JOIN"].includes(v.join)?"var(--accent)":"var(--bg-elevated)"} stroke="var(--border)"/><circle cx="275" cy="64" r="50" fill={v.join==="LEFT ANTI JOIN"?"var(--bg-elevated)":"var(--accent)"} clipPath="url(#join-left-circle)"/></svg><svg className="bench-chart" viewBox={"0 0 480 "+Math.max(130,20*Math.max(left.length,right.length)+40)} role="img" aria-label="Matching row connections">
   {pairs.map(([i,j])=><path key={i+"-"+j} d={"M120 "+(30+i*20)+"L360 "+(30+j*20)} stroke="var(--accent)" opacity=".6"/>)}
   {left.map((r,i)=><text key={i} x="10" y={34+i*20} fill="var(--text-primary)" fontSize="12">{i+1}. {r.name.slice(0,12)}</text>)}{right.map((r,i)=><text key={i} x="370" y={34+i*20} fill="var(--text-primary)" fontSize="12">{i+1}. {label(r.id)}</text>)}</svg></>,table:{headers,rows},text:markdown(rows,headers),caption:"Join matches use equality between non-NULL keys. Unmatched included rows show NULL on the missing side."};
 }
};
