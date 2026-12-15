(() => {
  // Supply a uniform clock for repeatable end-to-end tests. No application
  // state, ray hits or rendered pixels are injected by the test harness.
  const next=window.requestAnimationFrame.bind(window);
  let pending=[],ticks=null;
  window.requestAnimationFrame=cb=>{
    if(!document.body?.dataset.ready)return next(cb);
    pending.push(cb);return pending.length;
  };
  window.advanceFrame=ms=>{
    ticks=ticks===null?performance.now():ticks+ms;
    const list=pending;pending=[];for(const f of list)f(ticks)
  };
})();
