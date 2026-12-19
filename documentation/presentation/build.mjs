import fs from 'node:fs/promises'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
const {RUNTIME,SKILL}=process.env
process.env.RUNTIME_NODE_MODULES=path.join(RUNTIME,'node/node_modules')
const imp=(...p)=>import(pathToFileURL(path.join(...p)).href)
const {Presentation,PresentationFile}=await imp(RUNTIME,'node/node_modules/@oai/artifact-tool/dist/artifact_tool.mjs')
const {defineLayoutSlot,addSlideNumber,fillLayoutSlot}=await imp(SKILL,'container_tools/native_layout_slots.mjs')
const {finalizePresentation,makeSpeakerNotesParagraphs}=await imp(SKILL,'container_tools/artifact_tool_utils.mjs')
const temp=path.resolve(process.env.DECK_WORK || '.local/deck')
await fs.mkdir(temp,{recursive:true});await fs.mkdir('deliverables',{recursive:true})
const fontPolicy={basis:'design',families:['Arial']}
const deck=Presentation.create({slideSize:{width:1280,height:720}})
const pos=(left,top,width,height)=>({left,top,width,height})
const navy='#10263D',teal='#00776E'
const style=(n,bold=false,color=navy)=>({fontSize:n+'pt',typeface:'Arial',color,bold,verticalAlignment:'top',insets:{left:0,right:0,top:0,bottom:0}})
const master=deck.masters.add('Exercise results')
const layout=deck.layouts.add('Evidence')
layout.setParentLayoutId(master.id)
const title=defineLayoutSlot(layout,{name:'Title',type:'title',index:0,position:pos(54,42,1170,72),style:style(32,true)})
addSlideNumber(master,{position:pos(1194,665,46,30),style:style(12,false,teal)})
const text=(s,txt,rect,st,name='Body')=>{const sh=s.shapes.add({name,geometry:'textbox',position:rect,fill:'none',line:{fill:'none',width:0,style:'solid'}});sh.text=txt;sh.text.style=st}
const image=async(s,file,position,fit='contain')=>s.images.add({blob:await fs.readFile('documentation/screenshots/'+file+'.png'),contentType:'image/png',alt:'ResQNet training interface, '+file,position,fit})
const notes=(slide,cue,source)=>slide.speakerNotes.text=makeSpeakerNotesParagraphs({cues:[cue],sources:[source]})
const cover=deck.slides.add()
cover.background.fill=navy
await image(cover,'cover',pos(440,0,840,720),'cover')
text(cover,'ResQNet',pos(46,158,380,87),style(48,true,'#FFFFFF'),'Title')
text(cover,'Disaster response and resource management',pos(49,277,348,165),style(24,false,'#BFEDE9'),'Subtitle')
text(cover,'Marla Karthikeyan',pos(49,543,358,44),style(18,true,'#FFFFFF'))
text(cover,'Full Stack Application Development\nProject 42',pos(49,597,355,80),style(14,false,'#C5D7E9'))
notes(cover,'What happens when two coordinators choose the same team? This classroom exercise tests that conflict.','Project proposal, page 1. Cover artwork from the running simulation.')
const data=[
['A shared queue for the response team','dashboard','What needs attention?','The command centre shows open reports alongside team availability and shelter capacity.','Who can act?','Ten roles share the exercise. The server checks each request against the operator’s permissions.','Compare an officer’s verification queue with the read-only analyst view.','Dashboard screenshot and Seed.java role definitions.'],
['Officers review potential duplicates','incidents-11440','How matching works','The score combines word overlap and disaster category with distance and elapsed time.','What the trial found','Scoring found four of four known pairs but also flagged two unrelated reports. Exact text found one pair.','An officer can link two reports, keep them separate or undo a merge. Eight pairs cannot establish field performance.','Experiments, summary.json, duplicates. Incident detail screenshot.'],
['The server prevents double booking',null,'1 approval','Two simultaneous requests competed for one team. The database accepted one assignment.','Team release','Resolution frees the team and releases unused stock reservations in the same transaction.','Walk through the competing requests. The second transaction checks team availability after the first commits.','WorkflowTest.java, race and inventory. Cases.java, release.'],
['The map shows simulated coverage','map1440','Location search','A radius query returns nearby sites. Operators can inspect reported demand and available resources.','Travel limits','The map uses fictional geography. Its illustrative paths cannot establish travel time or safety.','Move the geofence and compare the list of nearby sites. The desktop profile uses a different distance calculation.','Operations map screenshot. Api.java, near.'],
['A reservation reduces available stock','inventory1440','Batch records','The ledger records the lot, expiry and warehouse. A reservation keeps units on hand but sets them aside.','A boundary test','A test reserved seven of eight units. The server rejected an attempt to issue two more.','The shelter test uses the same principle. A group can enter only if enough places remain.','Inventory screenshot and WorkflowTest.java, inventory and capacity.'],
['Classification still needs human review',null,'1.000','Category macro F1 across nine disaster types. A keyword rule scored 0.097 on the same test set.','0.991','Severity macro F1 across three levels. Shared vocabulary makes these synthetic reports easier to classify.','The 108 test reports use held-out phrases. Ask how multilingual field data might change these results.','Synthetic test split, ai-service/artifacts/metrics.json, category_test, keyword_test and severity_test.'],
['A forecast depends on the available history','forecasts1440','Chronological test','On a synthetic 90-day series, ridge regression had a mean absolute error of 1.00 unit. The moving average had 4.61.','Exercise data','The interface flags sparse history. Its error range describes recent misses and offers no guarantee.','The separate 90-day experiment has trend and weekly seasonality. The screenshot shows the current database.','Experiments, summary.json, forecast. Forecast screenshot.'],
['Priority and distance lead to different choices',null,'15 priority points','Minimum-cost matching covered six of 20 reports, with an estimated total distance of 146 km.','124 km','The nearest-team rule covered six reports and earned 13 points. Both methods left 14 reports waiting.','These medians use one synthetic configuration repeated 100 times. A dispatcher still approves each team in the app.','Experiments, summary.json, allocation. Priority weights run from one to three.'],
['What the local tests establish',null,'30.54 ms','Median response time for 120 dashboard reads with four workers. The 95th percentile was 48.20 ms.','Next study','Time the same 20 reports with a spreadsheet and ResQNet. Alternate which tool participants use first.','The local PostGIS read test used 48 reports. It cannot measure human decision speed. No emergency service received a message.','Experiments, summary.json, performance. Project proposal, page 2.']
]
for(const [heading,pic,h1,a,h2,b,cue,source] of data){
 const s=deck.slides.add({layoutId:layout.id})
 s.background.fill='#FFFFFF'
 fillLayoutSlot(s,title,heading)
 if(pic){
 await image(s,pic,pos(54,132,744,496))
 for(const [y,h,body] of [[150,h1,a],[396,h2,b]]){
 text(s,h,pos(831,y,406,49),style(20,true,teal),'Panel heading')
 text(s,body,pos(831,y+55,388,182),style(17))}
 }else{
 for(const [x,h,body] of [[56,h1,a],[666,h2,b]]){
 text(s,h,pos(x,219,566,100),style(32,true,teal),'Panel heading')
 text(s,body,pos(x,337,522,228),style(21))}
 }
 notes(s,cue,source)
}
const candidatePath=path.join(temp,'draft.pptx')
await(await PresentationFile.exportPptx(deck)).save(candidatePath)
for(const [i,slide] of deck.slides.items.entries()){
 const preview=await deck.export({slide,format:'png',scale:1})
 await fs.writeFile(path.join(temp,'p'+i+'.png'),new Uint8Array(await preview.arrayBuffer()))
}
const finalPath=path.resolve(process.env.DECK_OUTPUT || 'deliverables/ResQNet_Professional_Presentation.pptx')
await finalizePresentation({workspaceDir:process.cwd(),candidatePath,finalPath,pythonExecutable:path.join(RUNTIME,'python/python.exe'),integrityValidatorPath:path.join(SKILL,'container_tools/inspect_presentation_package_integrity.py'),layoutValidatorPath:path.join(SKILL,'container_tools/inspect_presentation_layout_geometry.py'),layoutArgs:['--expected-slide-size-emu','12192000,6858000','--validate-bullet-geometry'],requiredNativeTableOwnerSlides:[],requiredNativeChartOwnerSlides:[],fontPolicy,verifyArtifactToolImport:true,receiptPath:path.join(temp,'validation.json')})
console.log('Delivered',finalPath)
