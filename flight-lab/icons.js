const $=id=>document.getElementById(id);
const paths={
 fleet:"M9 5a3 3 0 1 0 6 0 3 3 0 1 0-6 0ZM2 17a3 3 0 1 0 6 0 3 3 0 1 0-6 0Zm14 0a3 3 0 1 0 6 0 3 3 0 1 0-6 0ZM10 9l-2 3m6-3 2 3m-6 5h4",
 map:"m3 5 6-3 6 3 6-3v17l-6 3-6-3-6 3ZM9 2v17m6-14v17",
 book:"M12 6Q8 3 2 4v15q6-1 10 2 4-3 10-2V4q-6-1-10 2v15",
 keyboard:"M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2ZM6 9h.1m3.9 0h.1m3.9 0h.1m3.9 0h.1M6 12h.1m3.9 0h.1m3.9 0h.1m3.9 0h.1M8 15.5h8",
 reset:"M3 10a9 9 0 1 1 1.5 7M3 4v6h6",
 pause:"M8 4v16M16 4v16",full:"M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6",
 small:"M9 3v6H3m18 0h-6V3M9 21v-6H3m18 0h-6v6",
 expand:"M15 4h5v5m0-5-6 6M9 20H4v-5m0 5 6-6",
 chev:"m6 9 6 6 6-6",x:"M6 6l12 12M6 18 18 6",next:"m9 5 7 7-7 7",
 flag:"M5 22V3c5-3 9 4 15 0v11c-6 4-10-3-15 0",
 clock:"M12 6a8 8 0 1 1 0 16 8 8 0 1 1 0-16ZM9 2h6m-3 0v4m6 2 2-2m-8 4v4l3 1",
 trophy:"M6 3h12v5a6 6 0 0 1-12 0ZM6 5H2v1a5 5 0 0 0 5 5m11-6h4v1a5 5 0 0 1-5 5M12 14v4m-4 3h8l-1-3H9Z",
 impact:"m10 4-8 14q-.9 2 1.4 2h17.2q2.4 0 1.4-2L14 4q-2-3-4 0ZM12 9v4m0 3.2v.2",
 alt:"M4 20h16M12 16V3M6 9l6-6 6 6",speed:"M4 19a10 10 0 1 1 16 0H4ZM12 14l5-6m-5 6h.1M5 12h1m6-6v1",
 camera:"M3 7q0-2 2-2h9q2 0 2 2v10q0 2-2 2H5q-2 0-2-2ZM16 10l6-4v12l-6-4",
 settings:"M3 6h4m4 0h10M3 12h11m4 0h3M3 18h4m4 0h10M7 6a2 2 0 1 1 4 0 2 2 0 1 1-4 0m7 6a2 2 0 1 1 4 0 2 2 0 1 1-4 0M7 18a2 2 0 1 1 4 0 2 2 0 1 1-4 0",
 controls:"M8 6h8q4 0 5 5l1 6q0 5-4 2l-3-3H9l-3 3q-4 3-4-2l1-6q1-5 5-5ZM6 11h4m-2-2v4m7-1.5h.2M18 10h.2",
 usb:"M12 20V2m-3 4 3-4 3 4M5 9v4l7 4m7-9v3l-7 4m-2 5a2 2 0 1 1 4 0 2 2 0 1 1-4 0M17.5 5h3v3h-3ZM4 8a1 1 0 1 1 2 0 1 1 0 1 1-2 0",
 hand:"M8 14V4a1.6 1.6 0 0 1 3.2 0v8-4a1.6 1.6 0 0 1 3.2 0v4-3a1.6 1.6 0 0 1 3.2 0v3-1a1.6 1.6 0 0 1 3.2 0v4q0 7-7 7-5 0-7-4l-3-5q0-3 3-1l1.2 2",
 take:"M3 20h18M12 15V3m-5 5 5-5 5 5M4 13h3m10 0h3",
 land:"M3 20h18M12 3v12m-5-5 5 5 5-5M3 6h4m10 0h4",
 power:"M7 5a9 9 0 1 0 10 0M12 2v10",
 check:"m4 12 5 5L20 6",play:"M6 3v18l15-9ZM6 3",target:"M12 3a9 9 0 1 0 .01 0M12 0v6m0 12v6M0 12h6m12 0h6M12 12h.1",
 magnet:"M3 4h6v10a3 3 0 0 0 6 0V4h6v10a9 9 0 0 1-18 0ZM3 9h6m6 0h6",
 motor:"M5 3h14v4H5zM12 7v6a4 4 0 1 1-4 4M8 3v4m8-4v4"
};
function icon(n){return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[n]+'"'+(n==="pause"?' style="stroke-width:3.3"':"")+'/></svg>'}
function I(n){return '<i data-icon="'+n+'">'+icon(n)+'</i>'}
document.querySelectorAll("i[data-icon]").forEach(i=>i.innerHTML=icon(i.dataset.icon));
