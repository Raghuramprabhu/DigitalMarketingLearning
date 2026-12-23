const $=s=>document.querySelector(s),main=$('main'), game=document.body.dataset.game
const games=[
 ['book-cricket','Book Cricket','yellow','Flip a textbook. Chase the score. Pray the page doesn’t end in zero.'],
 ['hand-cricket','Hand Cricket','mint','Show your number. Match your rival’s hand and the batter is out.'],
 ['pen-fight','Pen Fight','pink','Pull back, aim and flick. Knock the other pen off the desk.']
]
const ink='#192747',paper='#fffbed'
function art(i,n=124){
 const pen=(x,y,a,c)=>`<g transform="translate(${x} ${y}) rotate(${a})"><path fill="${c}" d="M0 -9H116L140 0 116 9H0Z"/><path fill="white" d="M116 -9L140 0 116 9Z"/><path d="M9 -9V9M75 -9V9M85 -9V9M95 -9V9M8 -15H53V-9"/><path stroke="white" stroke-width="3" d="M18 -3H63"/></g>`
 return `<svg aria-hidden="true" viewBox="0 0 320 220"><g stroke="${ink}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none">
 <ellipse cx="160" cy="190" rx="105" ry="9" fill="${ink}" opacity=".15"/>
 <path d="M46 91h20m-10 -10v20M254 46h16m-8 -8v16M254 160l12 12m-12 0 12 -12"/>
 ${i===0?`<g transform="rotate(-9 160 110)">
 <path fill="#3174db" d="M48 64H272V178H174Q160 194 146 178H48Z"/>
 <path fill="#ead5ad" d="M56 63V169Q124 158 160 179Q202 158 264 169V63Z"/>
 <path fill="${paper}" d="M59 51Q120 39 160 66Q200 39 261 51V157Q204 145 160 173Q120 145 59 157ZM160 66V173"/>
 <path stroke-width="3" stroke="#8595ac" d="M76 74q38 -3 66 10M76 90q38 -3 66 10M76 106q38 -3 66 10M76 122q38 -3 66 10M181 80q30 -11 62 -7"/>
 <text x="211" y="133" text-anchor="middle" font-family="monospace" font-size="33" font-weight="bold" stroke="none" fill="${ink}">${n}</text>
 </g>${n===124?'<circle cx="91" cy="138" r="32" fill="#ec4936"/><path stroke="white" stroke-dasharray="4 5" d="M67 121Q99 127 107 162M72 115Q104 121 113 157"/>':''}`:
 i===1?`<g transform="rotate(-10 160 110)" fill="#ffbd82"><path d="M117 173Q90 154 97 111L88 47Q88 28 106 33Q114 34 132 91L157 28Q166 10 181 23Q190 28 166 97Q184 79 198 99Q225 92 226 118Q226 161 196 175L196 195H117Z"/>
 <path d="M166 97L159 125Q160 143 178 139L198 99L189 126Q187 145 206 138L220 118"/>
 <path d="M101 135Q93 104 119 100L164 105Q179 113 168 126Q161 132 139 127Q155 140 150 154"/>
 <path fill="#3675e1" d="M109 170H202V198H109Z"/><path d="M125 171V198M140 171V198"/>
 <path d="M128 38V21M203 66L222 50M211 78L237 76"/></g>`:
 `<path fill="#ffdf54" d="M160 17L172 81 212 45 192 95 245 93 190 122 224 149 178 138 173 188 152 143 119 168 127 127 80 128 126 103 103 65 147 85Z"/>
 ${pen(35,185,-34,'#548cff')}${pen(286,181,213,'#ee473c')}<path d="M58 142L92 121M240 126L267 143M135 51L124 33"/>`}
 </g></svg>`
}
let audio,sound=false
function beep(freq=420){
 if(!sound||!audio)return
 const o=audio.createOscillator(),g=audio.createGain()
 o.frequency.value=freq;o.connect(g);g.connect(audio.destination);g.gain.value=.08
 g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.16);o.start();o.stop(audio.currentTime+.17)
}
$('#sound').onclick=e=>{
 audio??=new AudioContext();audio.resume();sound=!sound;e.currentTarget.textContent=sound?'Sound on':'Sound off';beep()
}
const id=games.findIndex(g=>g[0]===game)
if(id<0){
 main.innerHTML=`<h1>Last Bench <em>Arcade</em></h1><p class="subtitle">Three games. One lunch break. Class of ’99.</p><section class="cards">${games.map(([slug,name,color,desc],i)=>`<a class="card" style="--color:var(--${color})" href="./${slug}/"><div class="art"><small>NO. 0${i+1}</small>${art(i)}</div><div class="copy"><h2>${name}</h2><p>${desc}</p><span class="play">Play now <span>→</span></span></div></a>`).join('')}</section><footer>“Psst… teacher’s coming!”</footer>`
}else{
 const [,name,color]=games[id]
 document.title=name+' · Last Bench Arcade'
 main.className='game';main.style.setProperty('--color','var(--'+color+')')
 main.innerHTML=`<div class="row"><a href="../">← All games</a><button id="rules">How to play</button></div><h1>${name}</h1><section class="panel"><div class="board"></div><div id="stage"></div><div id="status" role="status"></div><div id="log"></div><div id="actions"></div><div id="cam"></div></section><footer><button class="secondary" id="restart">Restart match</button></footer><dialog><h2>${name}</h2><p>${[
 'You bat first. Flip a random even page and read its last digit. A 2, 4 or 6 scores that many runs. An 8 is a single and 0 is out. Flip for your opponent in the chase.',
 'Pick 1–6 by tapping or showing the camera your fingers. A thumb alone means 6. Hold still to play, then lower your hand before the next ball. The computer picks independently. Matching numbers dismiss the batter. Otherwise the batter scores their number. You bat first, then bowl.',
 'You play blue against the computer. Drag back from your pen and release like a slingshot. A longer pull delivers a harder shot. Grab near an end to add spin. Pens fall when their centre crosses the edge. If both fall or neither falls after 24 shots, the round is a draw. First to three wins.'
 ][id]}${id<2?' Each side gets six balls or one wicket. The chase ends as soon as the target is reached. Equal totals are a tie.':''}</p><form method="dialog"><button>Got it</button></form></dialog>`
 $('#rules').onclick=()=>$('dialog').showModal()
 $('#restart').onclick=()=>location.reload()
 if(id===2)fight();else cricket()
}
function board(a,x,b,y,c,z){
 $('.board').innerHTML=[[a,x],[b,y],[c,z]].map(([s,v])=>`<div><small>${s}</small><div class="score">${v}</div></div>`).join('')
}
function statusLine(t){$('#status').textContent=t}
function cricket(){
 let scores=[0,0],side=0,balls=[],phase='play',locked=false,stop=()=>{}
 const stage=$('#stage'),act=$('#actions')
 function draw(){
 board('You',scores[0],side?'Target':'Balls',side?scores[0]+1:balls.length+'/6','CPU',scores[1])
 $('#log').textContent=(side?'CHASE ':'BAT ')+balls.concat(Array(6-balls.length).fill('·')).join(' ')
 }
 function gesture(n){
 const thumb=n===5||n===6
 return `<svg aria-hidden="true" viewBox="0 0 120 126"><g fill="#ffc38d" stroke="${ink}" stroke-width="3" stroke-linejoin="round">
 <rect x="39" y="62" width="66" height="54" rx="17"/>
 ${[23,13,20,32].map((y,i)=>`<rect x="${39+i*17}" y="${n>i&&n<6?y:54}" width="16" height="${n>i&&n<6?85-y:26}" rx="8"/>`).join('')}
 <path stroke="none" d="M41 81H102V96H41Z"/>
 <path d="${thumb?'M43 107L13 76Q5 63 20 62L42 77':'M41 105Q23 75 48 72L75 76Q82 89 59 90L62 98'}"/>
 <path fill="#426cdc" d="M40 110H99V124H40Z"/></g></svg>`
 }
 function hands(a,b){return `<div class="hands"><div>YOU${gesture(a)}<b>${a}</b></div>VS<div>CPU${gesture(b)}<b>${b}</b></div></div>`}
 function controls(){
 act.innerHTML=id?'<div class="nums">'+[1,2,3,4,5,6].map(n=>`<button data-n="${n}">${n}</button>`).join('')+'</div>':`<button>${side?'Flip for CPU':'Flip page'} ↗</button>`
 act.querySelectorAll('button').forEach(b=>b.onclick=()=>play(+b.dataset.n))
 }
 function play(n){
 if(phase!=='play'||locked||$('dialog').open)return
 locked=true;setTimeout(()=>locked=false,320)
 let run,out,detail
 if(id){
 const cpu=1+Math.floor(Math.random()*6)
 out=cpu===n;run=side?cpu:n;stage.innerHTML=hands(n,cpu);detail=out?'Same number!':(side?'CPU scores':'You score')
 }else{
 const page=2+2*Math.floor(Math.random()*250),d=page%10
 out=d===0;run=d===8?1:d;stage.innerHTML=art(0,page);detail='Page '+page+' →'
 }
 balls.push(out?'W':run)
 if(!out)scores[side]+=run
 beep(out?140:350+run*70)
 stage.classList.remove('pop');void stage.offsetWidth;stage.classList.add('pop')
 draw()
 const result=detail+' '+(out?'OUT!':run+' run'+(run===1?'':'s'))
 statusLine(result)
 if(out||balls.length===6||(side&&scores[1]>scores[0])){
 phase='break'
 if(!side){
 statusLine(result+' · CPU needs '+(scores[0]+1)+' to win')
 act.innerHTML='<button>Start chase →</button>'
 act.firstChild.onclick=()=>{side=1;balls=[];phase='play';draw();controls();statusLine(id?'You bowl. Match the CPU to win.':'Flip for the CPU. Hope for a zero!');stage.innerHTML=id?hands('?','?'):art(0,2)}
 }else{
 stop();$('#cam').innerHTML=''
 statusLine(result+' · '+(scores[0]===scores[1]?'Match tied!':scores[0]>scores[1]?'You win!':'CPU wins!'))
 act.innerHTML='<button>Play again</button>';act.firstChild.onclick=()=>location.reload()
 }
 }
 }
 draw();controls();stage.innerHTML=id?hands('?','?'):art(0,2)
 statusLine(id?'You bat first. Choose 1–6.':'You bat first. Last digit scores. 8 = 1, 0 = out.')
 if(id)stop=camera(play)
}
function fingers(p){
 const d=(a,b)=>Math.hypot(p[a].x-p[b].x,p[a].y-p[b].y)
 const count=[8,12,16,20].filter(t=>d(t,0)>1.22*d(t-2,0)).length
 const thumb=d(4,17)>1.22*d(3,17)&&d(4,5)>.52*d(5,17)
 return count?count+Number(thumb):thumb?6:0
}
function camera(play){
 const box=$('#cam')
 box.innerHTML='<button class="secondary" id="camera">Use camera</button><div id="preview"></div>'
 const button=$('#camera'),preview=$('#preview')
 let token=0,active=false,stream,model,timer
 function stop(){
 token++;active=false;clearTimeout(timer);stream?.getTracks().forEach(t=>t.stop());model?.close();model=null
 preview.innerHTML='';button.textContent='Use camera'
 }
 addEventListener('pagehide',stop)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
 button.onclick=async()=>{
 if(active)return stop()
 active=true;button.textContent='Stop camera'
 const key=++token
 preview.innerHTML='<p>Loading hand tracking… Video stays on this device.</p><video muted playsinline></video>'
 const v=preview.querySelector('video'),msg=preview.querySelector('p')
 try{
 const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:480,height:360},audio:false})
 if(key!==token)return s.getTracks().forEach(t=>t.stop())
 stream=s;v.srcObject=s;await v.play()
 const url='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304'
 const {HandLandmarker,FilesetResolver}=await import(url+'/vision_bundle.mjs')
 const files=await FilesetResolver.forVisionTasks(url+'/wasm')
 if(key!==token)return
 const m=await HandLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'},runningMode:'VIDEO',numHands:1})
 if(key!==token)return m.close()
 model=m
 let last=0,since=0,wait=false
 function scan(){
 if(key!==token)return
 try{
 const now=performance.now(),p=m.detectForVideo(v,now).landmarks[0],n=p?fingers(p):0
 if(n!==last){last=n;since=now}
 if(!n&&now-since>350)wait=false
 if(!wait&&n&&now-since>750&&!$('dialog').open){wait=true;play(n)}
 msg.textContent=wait?'Lower your hand to reset':n?'Hold steady · '+n:'Show 1–5 fingers or thumb only for 6'
 if(key===token)timer=setTimeout(scan,90)
 }catch{fail()}
 }
 scan()
 }catch{fail()}
 function fail(){if(key===token){stop();preview.textContent='Camera or hand tracking unavailable. Tap a number to play.'}}
 }
 return stop
}
function fight(){
 const W=500,H=330,L=61,R=10,score=[0,0]
 $('#stage').innerHTML='<canvas width="1000" height="660" aria-label="Blue pen on the left, red opponent on the right"></canvas>'
 const canvas=$('canvas'),c=canvas.getContext('2d')
 c.scale(2,2)
 const make=(x,y,a,color)=>({x,y,a,color,vx:0,vy:0,w:0})
 let pens,drag,turn,shots,round=1
 function reset(){
 pens=[make(128,190,-1.25,'#2463de'),make(372,134,1.83,'#da352e')]
 turn=0;shots=0;drag=null;board('Blue · You',score[0],'Round',round,'Red · CPU',score[1])
 $('#actions').innerHTML='';$('#log').textContent='FIRST TO 3'
 statusLine('Pull back from the blue pen, then release.');paint()
 }
 const point=(p,t)=>[p.x+t*Math.cos(p.a),p.y+t*Math.sin(p.a)]
 const near=(p,x,y)=>Math.max(-L,Math.min(L,(x-p.x)*Math.cos(p.a)+(y-p.y)*Math.sin(p.a)))
 function paint(){
 c.fillStyle='#eab779';c.fillRect(0,0,W,H)
 for(let y=0;y<H;y+=55){
 c.fillStyle='#a5613138';c.fillRect(0,y,W,2)
 for(let k=0;k<5;k++)c.fillRect((k*137+y)%420,y+8*k+7,53+14*k,1)
 }
 c.strokeStyle='#925c37';c.lineWidth=6;c.strokeRect(0,0,W,H)
 c.fillStyle='#91542888';c.font='bold 16px monospace';c.fillText('IX B',20,30)
 for(const p of pens){
 c.save();c.translate(p.x,p.y);c.rotate(p.a)
 c.fillStyle=ink;c.fillRect(-70,-10,133,23);c.fillStyle=p.color;c.fillRect(-68,-8,130,16)
 c.fillStyle=paper;c.fillRect(-61,-5,42,3);c.fillRect(-15,-8,4,16)
 for(let x=26;x<60;x+=7)c.fillRect(x,-8,2,16)
 c.beginPath();c.moveTo(62,-9);c.lineTo(76,0);c.lineTo(62,9);c.closePath();c.fill();c.strokeStyle=ink;c.lineWidth=2;c.stroke()
 c.restore()
 }
 if(drag){
 const {x,y,dx,dy}=drag
 c.save();c.translate(x,y);c.rotate(Math.atan2(dy,dx));c.fillStyle=ink
 let length=Math.hypot(dx,dy)
 c.fillRect(0,-3,length,6);c.beginPath();c.moveTo(length+13,0);c.lineTo(length-4,-10);c.lineTo(length-4,10);c.fill();c.restore()
 }
 }
 function pos(e){const b=canvas.getBoundingClientRect();return [(e.clientX-b.left)*W/b.width,(e.clientY-b.top)*H/b.height]}
 canvas.onpointerdown=e=>{
 if(turn!==0||drag)return
 const [x,y]=pos(e),p=pens[0],t=near(p,x,y),[a,b]=point(p,t)
 if(Math.hypot(x-a,y-b)>34)return
 canvas.setPointerCapture(e.pointerId);drag={x,y,t,dx:0,dy:0,id:e.pointerId}
 }
 canvas.onpointermove=e=>{
 if(!drag||drag.id!==e.pointerId)return
 const [x,y]=pos(e),dx=drag.x-x,dy=drag.y-y,k=Math.min(1,118/Math.hypot(dx,dy))
 drag.dx=dx*k;drag.dy=dy*k;paint()
 }
 canvas.onpointercancel=()=>{drag=null;paint()}
 canvas.onpointerup=e=>{
 if(!drag||drag.id!==e.pointerId)return
 canvas.onpointermove(e)
 const {dx,dy,t}=drag;drag=null
 if(Math.hypot(dx,dy)<7)return paint()
 shoot(dx,dy,t)
 }
 function collide(){
 const [a,b]=pens
 let min=2*R,hit
 for(const end of [-L,L])for(const reverse of [false,true]){
 const p=reverse?b:a,q=reverse?a:b,[x,y]=point(p,end),[u,v]=point(q,near(q,x,y)),d=Math.hypot(x-u,y-v)
 if(d<min){min=d;hit=[p,q,x,y,u,v]}
 }
 if(!hit||!min)return
 const [p,q,x,y,u,v]=hit,nx=(u-x)/min,ny=(v-y)/min
 const hp=(x-p.x)*ny-(y-p.y)*nx,hq=(u-q.x)*ny-(v-q.y)*nx,I=1600
 const speed=(p.vx-q.vx)*nx+(p.vy-q.vy)*ny+p.w*hp-q.w*hq
 const push=(2*R-min)/2
 p.x-=nx*push;p.y-=ny*push;q.x+=nx*push;q.y+=ny*push
 if(speed<=0)return
 const j=1.86*speed/(2+(hp*hp+hq*hq)/I)
 p.vx-=nx*j;p.vy-=ny*j;p.w-=hp*j/I;q.vx+=nx*j;q.vy+=ny*j;q.w+=hq*j/I
 if(speed>2)beep(880)
 }
 function shoot(dx,dy,t){
 const who=turn,p=pens[turn];turn=-1;shots++;beep(300)
 p.vx=dx*.13;p.vy=dy*.13;p.w=t*(Math.cos(p.a)*p.vy-Math.sin(p.a)*p.vx)/3800
 statusLine(who?'Red flicks!':'Blue flicks!')
 let last=performance.now(),acc=0
 function frame(now){
 acc+=Math.min(50,now-last)*.06;last=now
 while(acc>=.25){
 for(const p of pens){
 p.x+=p.vx/4;p.y+=p.vy/4;p.a+=p.w/4
 p.vx*=.992;p.vy*=.992;p.w*=.989
 p.out||=p.x<0||p.x>W||p.y<0||p.y>H
 }
 if(!pens.some(p=>p.out))collide()
 acc-=.25
 }
 paint()
 if(pens.some(p=>Math.hypot(p.vx,p.vy,p.w*55)>.13))return requestAnimationFrame(frame)
 for(const p of pens)p.vx=p.vy=p.w=0
 if(pens.some(p=>p.out)||shots>=24){
 const winner=pens[0].out===pens[1].out?-1:pens[0].out?1:0
 if(winner>=0)score[winner]++
 board('Blue · You',score[0],'Round',round,'Red · CPU',score[1])
 const done=score.includes(3)
 statusLine(winner<0?'Draw!':(winner?'Red wins':'You win')+(done?' the match!':' the round!'))
 $('#actions').innerHTML='<button>'+(done?'Play again':'Next round')+'</button>'
 $('#actions button').onclick=()=>{if(done){score.fill(0);round=1}else round++;reset()}
 return
 }
 turn=1-who
 statusLine(turn?'Red is aiming…':'Your turn. Pull back and release.')
 if(turn)setTimeout(()=>{
 const [a,b]=pens,angle=Math.atan2(a.y-b.y,a.x-b.x)+(Math.random()-.5)*.46,power=78+Math.random()*34
 shoot(Math.cos(angle)*power,Math.sin(angle)*power,Math.random()*36-18)
 },650)
 }
 requestAnimationFrame(frame)
 }
 reset()
}
