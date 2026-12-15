"use strict";
(() => {
  const $ = id => document.getElementById(id);
  const data = window.VLSI_TRACE;
  const keys = ["ring", "traffic", "minimum"];
  if (data?.format !== 1 || keys.some(k => !data[k])) {
    $("explorer").hidden = true;
    $("missing").hidden = false;
    return;
  }
  const edge = $("edge"), seed = $("seed"), probe = $("probe");
  const pos = {ring:0,traffic:0,minimum:0};
  const initial = location.hash.slice(1);
  let mode = keys.includes(initial) ? initial : "ring";
  let timer = null;
  const cells = Array.from({length:64}, (_,i) => {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = i;
    b.tabIndex = -1;
    b.addEventListener("click", () => {probe.value = i; paintRing(rows());});
    $("cells").append(b);
    return b;
  });

  function rows() {
    return mode === "ring" ? data.ring[seed.value] : data[mode];
  }

  function toBit(hex,index) {
    return Number(BigInt("0x"+hex) >> BigInt(index) & 1n);
  }

  function paintRing(entries) {
    const now = entries[pos.ring], i = Number(probe.value);
    const points = [i,(i+63)%64,(i+2)%64,(i+1)%64];
    const word = BigInt("0x"+now.state);
    cells.forEach((b,n) => {
      const bit = Number(word >> BigInt(n) & 1n);
      b.classList.toggle("on",Boolean(bit));
      b.classList.toggle("target",i===n);
      b.classList.toggle("neighbor",i!==n&&points.includes(n));
      b.title = "Cell "+n+": "+bit;
      b.setAttribute("aria-label",b.title);
    });
    $("hex-state").textContent = "0x"+now.state;
    $("residue").textContent = String(now.out);
    $("capture").textContent = now.load ? "Seed loaded" : now.valid ? "Sample captured" : "Held output";
    const lookup = points.map(k=>toBit(now.state,k)).join("");
    const next = entries[pos.ring+1];
    $("rule").textContent = "Cell "+i+" reads ["+points.join(", ")+"] = "+lookup
      + (next ? " → "+toBit(next.state,i)+" at the next edge." : ". This is the last recorded edge.");
  }

  function paintTraffic(entries) {
    const now = entries[pos.traffic];
    ["g","y","r"].forEach((name,i)=> $("lamp-"+name).classList.toggle("on",now.lamps[i]==="1"));
    $("active").textContent = {"100":"Green","010":"Yellow","001":"Red"}[now.lamps];
    $("phase").textContent = now.state;
    $("counted").textContent = String(now.count);
  }

  function paintWindow(entries) {
    const now=entries[pos.minimum];
    $("min-in").textContent = String(now.input);
    $("min-bits").textContent = now.mask;
    const lane=now.mask.indexOf("1");
    $("min-decision").textContent = lane===-1 ? "Tie for lowest" : ["Newest","Middle","Oldest"][lane]+" wins";
    ["a","b","c"].forEach((k,i)=>{
      const cell=$("reg-"+k);
      cell.querySelector("strong").textContent = String(now.samples[i]);
      cell.classList.toggle("winner",i===lane);
    });
  }

  const SVG="http://www.w3.org/2000/svg";
  const plot=$("wave"), xStart=117, xEnd=809;
  function chartNode(tag, attrs, text) {
    const e=document.createElementNS(SVG,tag);
    for (const [k,v] of Object.entries(attrs)) e.setAttribute(k,String(v));
    if(text!==undefined) e.textContent=text;
    plot.append(e);
  }

  function paintWave(entries) {
    const last=entries.length-1;
    const x=i=>xStart+(xEnd-xStart)*i/last;
    const y=(lane,val)=>50+49*lane-(val?17:0);
    let lanes;
    if(mode==="ring") lanes=[["Enable",r=>r.enable],["Capture",r=>r.valid],["Bit 0",r=>toBit(r.state,0)]];
    if(mode==="traffic") lanes=[["Green",r=>r.lamps[0]==="1"],["Yellow",r=>r.lamps[1]==="1"],["Red",r=>r.lamps[2]==="1"]];
    if(mode==="minimum") lanes=[["Newest",r=>r.mask[0]==="1"],["Middle",r=>r.mask[1]==="1"],["Oldest",r=>r.mask[2]==="1"]];
    plot.replaceChildren();
    plot.setAttribute("aria-label",mode+" recorded waveform at edge "+pos[mode]+" of "+last);
    for(const k of [0,4,8,12,16,20,24,28,31]){
      chartNode("line",{x1:x(k),y1:15,x2:x(k),y2:164,class:"guide"});
      chartNode("text",{x:x(k),y:188,"text-anchor":"middle"},k);
    }
    lanes.forEach(([name,read],lane)=>{
      const ys=entries.map(row=>y(lane,read(row)));
      chartNode("text",{x:4,y:y(lane,false)-4},name);
      chartNode("line",{x1:xStart,x2:xEnd,y1:y(lane,false),y2:y(lane,false),class:"guide"});
      let d="M "+x(0)+" "+ys[0];
      for(let j=1;j<=last;j++)d+=" H "+x(j)+" V "+ys[j];
      chartNode("path",{d,class:"trace"});
    });
    chartNode("line",{x1:x(pos[mode]),x2:x(pos[mode]),y1:12,y2:163,class:"cursor"});
  }

  function paint() {
    const entries=rows(), now=pos[mode];
    edge.max=entries.length-1;
    edge.value=now;
    $("edge-number").textContent=now+" / "+(entries.length-1);
    $("prev").disabled=now===0;
    $("next").disabled=now===entries.length-1;
    const csvName=mode+".csv";
    $("csv").href=csvName;
    $("csv").title="SHA-256: "+data.hashes[csvName];
    if(mode==="ring")paintRing(entries);
    if(mode==="traffic")paintTraffic(entries);
    if(mode==="minimum")paintWindow(entries);
    paintWave(entries);
  }

  function stop() {
    if(timer!==null)clearInterval(timer);
    timer=null;
    $("play").setAttribute("aria-label","Play trace");
    $("play").setAttribute("aria-pressed","false");
    $("play").textContent="Play";
  }

  function setEdge(index) {
    pos[mode]=Math.max(0,Math.min(index,rows().length-1));
    paint();
  }

  function selectMode(next,focus,changeHash) {
    stop();
    mode=next;
    for(const k of keys) {
      $(k).hidden=k!==mode;
      const tab=$("tab-"+k);
      tab.setAttribute("aria-selected",String(k===mode));
      tab.tabIndex=k===mode?0:-1;
    }
    if(focus)$("tab-"+mode).focus();
    if(changeHash && location.hash!=="#"+mode)history.replaceState(null,"","#"+mode);
    paint();
  }

  for(const k of keys) {
    const tab=$("tab-"+k);
    tab.addEventListener("click",()=>selectMode(k,false,true));
    tab.addEventListener("keydown",e=>{
      const i=keys.indexOf(mode);
      const n={"ArrowLeft":(i+2)%3,"ArrowRight":(i+1)%3,"Home":0,"End":2}[e.key];
      if(n!==undefined){e.preventDefault();selectMode(keys[n],true,true);}
    });
  }
  window.addEventListener("hashchange",()=>{
    const target=location.hash.slice(1);
    if(keys.includes(target))selectMode(target,false,false);
  });

  $("prev").addEventListener("click",()=>{stop();setEdge(pos[mode]-1);});
  $("next").addEventListener("click",()=>{stop();setEdge(pos[mode]+1);});
  edge.addEventListener("input",()=>{stop();setEdge(Number(edge.value));});
  probe.addEventListener("input",()=>paintRing(rows()));
  seed.addEventListener("change",()=>{stop();setEdge(0);});
  plot.addEventListener("pointerdown",e=>{
    const rect=plot.getBoundingClientRect();
    const boxX=(e.clientX-rect.left)*840/rect.width;
    const wanted=Math.round((boxX-xStart)/(xEnd-xStart)*(rows().length-1));
    stop();setEdge(wanted);
  });
  $("play").addEventListener("click",()=>{
    if(timer!==null){stop();return;}
    if(pos[mode]===rows().length-1)setEdge(0);
    $("play").setAttribute("aria-label","Pause trace");
    $("play").setAttribute("aria-pressed","true");
    $("play").textContent="Pause";
    timer=setInterval(()=>{
      setEdge(pos[mode]+1);
      if(pos[mode]===rows().length-1)stop();
    },330);
  });

  selectMode(mode,false,false);
})();
