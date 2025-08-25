import React, { useEffect, useMemo, useState } from "react";

// ============================== LocalStorage Keys ==============================
const LS_TRIP = 'tp_sf_trip';
const LS_CITIES = 'tp_sf_cities';
const LS_BOOKINGS = 'tp_sf_bookings';
const LS_TRIPS = 'tp_sf_trips';

// ============================== Utils ==============================
const pad = (n:number|string) => String(n).padStart(2,'0');
const startOfDay = (d:Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d:Date, n:number) => { const x=new Date(d); x.setDate(x.getDate()+n); return x; };
const startOfWeekMon = (d:Date) => { const x=new Date(d); const day=(x.getDay()+6)%7; x.setDate(x.getDate()-day); x.setHours(0,0,0,0); return x; };
const eachDay = (s:Date,e:Date) => { const out:Date[]=[]; let cur=startOfDay(s); const last=startOfDay(e); while(cur<=last){ out.push(new Date(cur)); cur=addDays(cur,1);} return out; };
const fmtDateKey = (d:Date) => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const toISO = (d:Date) => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const fmtTime = (t?:string, clock24=false) => {
  if (!t) return '';
  const [hh,mm] = t.split(':');
  let h = Number(hh), m = Number(mm);
  if(Number.isNaN(h) || Number.isNaN(m)) return t as any;
  if (clock24) return `${pad(h)}:${pad(m)}`;
  const ampm = h>=12? 'pm':'am'; h=h%12; if(h===0) h=12; return `${h}:${pad(m)}${ampm}`;
};
const parseHM = (t?:string) => { if(!t) return null; const [h,m]=t.split(':').map(Number); if(Number.isNaN(h)||Number.isNaN(m)) return null; return {h,m}; };

function parseUserTime(input:string): string | null {
  const s=(input||'').trim().toLowerCase();
  if(!s) return '';
  const compact = s.match(/^([0-2]?\d)([0-5]\d)\s*([ap]m?)?$/);
  if(compact){ let h=+compact[1], mm=+compact[2]; const suf=(compact[3]||'').toLowerCase(); if(h>23) return null; if(suf){ if(h<1||h>12) return null; if(suf.startsWith('p')&&h<12) h+=12; if(suf.startsWith('a')&&h===12) h=0; } return `${pad(h)}:${pad(mm)}`; }
  const m = s.match(/^(\d{1,2})(?::?(\d{2}))?\s*([ap]m?)?$/i);
  if(!m) return null; let h=+m[1], mm=m[2]?+m[2]:0; const suf=(m[3]||'').toLowerCase(); if(mm<0||mm>59) return null; if(suf){ if(h<1||h>12) return null; if(suf.startsWith('p')&&h<12) h+=12; if(suf.startsWith('a')&&h===12) h=0; } else { if(h>23) return null; } return `${pad(h)}:${pad(mm)}`;
}

// ============================== Icons ==============================
const em = '1em';
const Icon = {
  planeUp: ({size}:{size?:number|string}={}) => (<span style={{ display:'inline-block', transform:'rotate(25deg)', fontSize: size ?? em }}>✈️</span>),
  // Arrival matches user's sample: same ✈️ rotated clockwise ~70°
  planeDown: ({size}:{size?:number|string}={}) => (<span style={{ display:'inline-block', transform:'rotate(70deg)', fontSize: size ?? em }}>✈️</span>),
  car: ({size}:{size?:number|string}={}) => (<span style={{ display:'inline-block', transform:'scaleX(-1)', fontSize: size ?? em }}>🚗</span>),
  activityEmoji: ({emoji, size}:{emoji:string,size?:number|string}) => (<span style={{ fontSize: size ?? em }}>{emoji}</span>),
  train: ({size}:{size?:number|string}={}) => (<span style={{ fontSize: size ?? em }}>🚆</span>),
  hotel: ({size}:{size?:number|string}={}) => (<span style={{ fontSize: size ?? em }}>🏨</span>),
  ticket: ({size}:{size?:number|string}={}) => (<span style={{ fontSize: size ?? em }}>🎟️</span>),
};

const ACTIVITY_ICON_CHOICES: {value:string,label:string}[] = [
  { value:'🌟', label:'🌟' },
  { value:'🏛️', label:'🏛️' },
  { value:'🏙️', label:'🏙️' },
  { value:'🏞️', label:'🏞️' },
  { value:'🎡', label:'🎡' },
  { value:'⛩️', label:'⛩️' },
];
const defaultActivityEmoji = '🌟';

// ============================== Styles ==============================
const styles:Record<string,any> = {
  app: { fontFamily:'Inter, system-ui, sans-serif', padding:16, maxWidth:1120, margin:'0 auto', background:'#fafafa' },
  headerWrap: { background:'#fff', border:'1px solid #eee', borderRadius:14, padding:16, marginBottom:12 },
  h1: { fontSize:12, color:'#6b7280', margin:0 },
  h2: { fontSize:28, fontWeight:800, margin:0 },
  btn: { padding:'6px 10px', borderRadius:8, border:'1px solid #e5e7eb', background:'#fff', color:'#111827', cursor:'pointer', lineHeight:1.2 },
  btnGhost: { padding:'6px 10px', borderRadius:8, border:'1px solid #e5e7eb', background:'#fff', color:'#111827', cursor:'pointer', lineHeight:1.2 },
  smallBtnGhost: { padding:'4px 8px', fontSize:12, borderRadius:999, border:'1px solid #e5e7eb', background:'#fff', color:'#111827', cursor:'pointer', lineHeight:1.2 },
  input: { padding:8, border:'1px solid #e5e7eb', borderRadius:8 },
  dateDisplay: { fontWeight:700, cursor:'pointer' },
  placeholder: { color:'#9ca3af' },
  tabBar: { display:'inline-flex', background:'#fff', border:'1px solid #e5e7eb', borderRadius:10, overflow:'hidden' },
  tabBtn: { padding:'6px 10px', fontSize:13, border:'none', background:'transparent', cursor:'pointer', color:'#6b7280' },
  tabBtnActive: { padding:'6px 10px', fontSize:13, border:'none', cursor:'pointer', background:'#111827', color:'#fff' },
  hr: { border:0, borderTop:'1px solid #eee', margin:'12px 0' },
  toggle: { display:'inline-flex', border:'1px solid #e5e7eb', borderRadius:999, overflow:'hidden', background:'#fff' },
  toggleSeg: { padding:'4px 8px', fontSize:12, cursor:'pointer', border:'none', background:'transparent', lineHeight:1.2 },
  toggleActive: { background:'#111827', color:'#fff' },
  grid7: { display:'grid', gridTemplateColumns:'repeat(7, 1fr)', gap:8 },
  dayCell: { border:'1px solid #e5e7eb', borderRadius:12, padding:8, minHeight:120, background:'#fff', display:'flex', flexDirection:'column', justifyContent:'flex-start' },
  dayCellGray: { border:'1px solid #e5e7eb', borderRadius:12, padding:8, minHeight:120, background:'rgba(156,163,175,0.4)', color:'#374151', display:'flex', flexDirection:'column', justifyContent:'flex-start' },
  tripDate: { fontWeight:600, fontSize:'0.85rem', cursor:'pointer' },
  tripCity: { fontWeight:700, marginTop:0, lineHeight:1.05, fontSize:'0.7em' },
  tripLinesWrap: { marginTop:4, fontSize:11, lineHeight:1.05, color:'#111' },
  tripLineBtn: { display:'grid', gridTemplateColumns:'16px 1fr', columnGap:6, width:'100%', textAlign:'left', border:'none', background:'transparent', padding:0, margin:'13px 0', cursor:'pointer', fontFamily:'"Inter Tight", Inter, system-ui, sans-serif', fontSize:11, lineHeight:1.1, alignItems:'center' },
  tripIcon: { width:16, display:'inline-block', textAlign:'center' },
};

// ============================== Modal & Date Picker ==============================
function Modal({ open, onClose, title, children }:{open:boolean,onClose:()=>void,title:string,children:any}){
  if(!open) return null as any;
  return (
    <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.4)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:1000 }}>
      <div style={{ background:'#fff', width:'min(760px, 94vw)', borderRadius:12, border:'1px solid #e5e7eb', boxShadow:'0 10px 30px rgba(0,0,0,0.2)' }}>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:12, borderBottom:'1px solid #e5e7eb' }}>
          <div style={{ fontWeight:700 }}>{title}</div>
          <button onClick={onClose} style={{ background:'transparent', border:'none', cursor:'pointer', fontSize:20, lineHeight:1 }}>×</button>
        </div>
        <div style={{ padding:12 }}>{children}</div>
      </div>
    </div>
  );
}

function monthMatrix(year:number, month:number){
  const first=new Date(year, month, 1); const start=startOfWeekMon(first); const cells:Date[]=[];
  for(let i=0;i<42;i++){ const d=new Date(start); d.setDate(start.getDate()+i); cells.push(d);} return cells;
}
function DatePicker({ initialISO, onSelect, onClose, fallbackMonth, minISO, maxISO }:{initialISO?:string,onSelect:(iso:string)=>void,onClose:()=>void,fallbackMonth?:string,minISO?:string,maxISO?:string}){
  const init = (()=>{
    if(initialISO){ const [Y,M,D]=initialISO.split('-').map(Number); if(Y && M>=1) return new Date(Y, M-1, D||1); }
    if(fallbackMonth){ const [Y,M]=fallbackMonth.split('-').map(Number); if(Y && M>=1) return new Date(Y, M-1, 1); }
    return new Date();
  })();
  const [viewY,setViewY]=useState(init.getFullYear());
  const [viewM,setViewM]=useState(init.getMonth());
  const cells=useMemo(()=>monthMatrix(viewY,viewM),[viewY,viewM]);
  const header=new Date(viewY,viewM,1).toLocaleString(undefined,{month:'long',year:'numeric'});
  const minD=minISO? new Date(minISO+'T00:00'):null; const maxD=maxISO? new Date(maxISO+'T00:00'):null;
  const inRange=(d:Date)=>(!minD||d>=minD)&&(!maxD||d<=maxD);
  const shift=(d:number)=>{ const nm=viewM+d; const ny=viewY+Math.floor(nm/12); setViewY(ny); setViewM((nm%12+12)%12); };
  return (
    <Modal open onClose={onClose} title={header}>
      <div style={{ display:'flex', justifyContent:'space-between', marginBottom:8 }}>
        <button style={styles.btnGhost} onClick={()=>shift(-1)}>{'<'}</button>
        <button style={styles.btnGhost} onClick={()=>shift(1)}>{'>'}</button>
      </div>
      <div style={styles.grid7}>
        {['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(w=>(<div key={w} style={{textAlign:'center',fontSize:12,color:'#6b7280'}}>{w}</div>))}
        {cells.map((d,i)=>{
          const iso=toISO(d); const inMonth=d.getMonth()===viewM; const allowed=inMonth&&inRange(d);
          const st= allowed? {padding:'6px 0',textAlign:'center',cursor:'pointer'} : {padding:'6px 0',textAlign:'center',color:'#9ca3af'};
          return (<div key={i} style={st} onClick={()=>{ if(allowed){ onSelect(iso); onClose(); } }}>{d.getDate()}</div>);
        })}
      </div>
    </Modal>
  );
}

// ============================== Cities Editor ==============================
function CitiesEditor({ initialCities, tripStart, tripEnd, onSave, onClose }:{initialCities:any[],tripStart?:string,tripEnd?:string,onSave:(rows:any[])=>void,onClose:()=>void}){
  const [rows,setRows]=useState(()=> (Array.isArray(initialCities)&&initialCities.length? initialCities:[{name:'',start:'',end:''}]).map(c=>({name:c.name||'',start:c.start||'',end:c.end||''})) );
  const [picker,setPicker]=useState<{index:number,field:'start'|'end'}|null>(null);
  const update=(i:number,key:string,val:string)=> setRows(r=> r.map((row,idx)=> idx===i?{...row,[key]:val}:row));
  const addRow=()=> setRows(r=>[...r,{name:'',start:'',end:''}]);
  const delRow=(i:number)=> setRows(r=> r.filter((_,idx)=> idx!==i));

  const colStyle={ display:'grid', gridTemplateColumns:'2fr 1fr 1fr 40px', gap:8, alignItems:'center', marginBottom:8 } as any;
  const dateSpan=(val?:string, onClick?:()=>void)=>(
    <span onClick={onClick} style={{ padding:'8px 10px', border:'1px solid #e5e7eb', borderRadius:8, cursor:'pointer', background:'#fff', minHeight:36, display:'inline-flex', alignItems:'center' }}>
      {val? new Date(val).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}): 'Select date'}
    </span>
  );

  const cmpISO=(iso?:string)=> iso? new Date(iso+'T00:00'):null;
  const minFor=(i:number,field:'start'|'end')=>{ const tS=cmpISO(tripStart); if(field==='start') return tS||undefined; const rowS=cmpISO(rows[i].start); return (rowS||tS||undefined); };
  const maxFor=(i:number,field:'start'|'end')=>{ const tE=cmpISO(tripEnd); return (tE||undefined); };

  const saveLabel = (initialCities&&initialCities.length)? 'Save Changes':'Save';

  return (
    <div>
      <div style={{ fontWeight:600, marginBottom:8 }}>City Name, Start Date, End Date</div>
      <div style={{ ...colStyle, fontSize:12, color:'#6b7280' }}>
        <div>City Name</div><div>Start Date</div><div>End Date</div><div></div>
      </div>
      {rows.map((row, i) => (
        <div key={i} style={colStyle}>
          <input value={row.name} onChange={e=>update(i,'name',(e.target as HTMLInputElement).value)} style={styles.input} />
          {dateSpan(row.start, ()=> setPicker({ index:i, field:'start' }))}
          {dateSpan(row.end, ()=> setPicker({ index:i, field:'end' }))}
          <button aria-label="Delete city" title="Delete" style={styles.smallBtnGhost} onClick={()=> delRow(i)}>🗑️</button>
        </div>
      ))}
      <div style={{ display:'flex', justifyContent:'space-between', marginTop:8 }}>
        <button style={styles.btnGhost} onClick={addRow}>Add City</button>
        <div style={{ display:'flex', gap:8 }}>
          <button style={styles.btnGhost} onClick={onClose}>Cancel</button>
          <button style={styles.btn} onClick={()=>{
            const cleaned = rows.filter(r=> r.name && r.start && r.end).map(r=>{ const s=new Date(r.start+'T00:00'); const e=new Date(r.end+'T00:00'); return (e<s)?{...r,end:toISO(s)}:r;});
            onSave(cleaned);
          }}>{saveLabel}</button>
        </div>
      </div>

      {picker && (
        <DatePicker
          initialISO={rows[picker.index][picker.field]}
          fallbackMonth={picker.field==='end' ? rows[picker.index].start || tripStart : (rows[picker.index].start || tripStart)}
          onSelect={(iso)=>{ update(picker.index, picker.field, iso); setPicker(null); }}
          onClose={()=> setPicker(null)}
          minISO={minFor(picker.index, picker.field) as any}
          maxISO={maxFor(picker.index, picker.field) as any}
        />
      )}
    </div>
  );
}

// ============================== Time Input ==============================
const TimeInput = ({value,onChange,labelText,allowEmpty=true,clock24}:{value:string,onChange:(v:string)=>void,labelText:string,allowEmpty?:boolean,clock24:boolean}) => {
  const [text,setText] = useState<string>(value? fmtTime(value,clock24) : '');
  useEffect(()=>{ setText(value? fmtTime(value,clock24) : ''); },[value,clock24]);
  const handleChange = (e:React.ChangeEvent<HTMLInputElement>) => {
    const v = (e.target as HTMLInputElement).value; setText(v); const parsed = parseUserTime(v); if(parsed!==null){ onChange(parsed); }
  };
  const handleBlur = () => {
    if(!text.trim()){
      if(allowEmpty){ onChange(''); setText(''); }
      else { setText(value? fmtTime(value,clock24): ''); }
      return;
    }
    const parsed = parseUserTime(text);
    if(parsed){ onChange(parsed); setText(fmtTime(parsed,clock24)); }
    else { setText(value? fmtTime(value,clock24): ''); }
  };
  return (
    <div>
      <div style={{ fontSize:12, color:'#6b7280', marginBottom:4 }}>{labelText}</div>
      <input placeholder={clock24? 'HH:MM' : 'h:mm am/pm'} value={text} onChange={handleChange} onBlur={handleBlur} inputMode="numeric" style={styles.input} />
    </div>
  );
};

// ============================== Booking Form ==============================
function BookingForm({ tripStart, tripEnd, onSave, onClose, initial, clock24, onDelete }:{tripStart?:string,tripEnd?:string,onSave:(b:any)=>void,onClose:()=>void,initial?:any,clock24:boolean,onDelete?:(id:number)=>void}){
  const [type,setType]=useState(initial?.type || '');
  const [picker,setPicker]=useState<{key:string}|null>(null);
  const [confirmDel,setConfirmDel]=useState(false);
  const [form,setForm]=useState<any>({
    id: initial?.id,
    type: initial?.type || '',
    title: initial?.title || '',
    city: initial?.city || '',
    startDate: initial?.startDate || '',
    startTime: initial?.startTime || '',
    endDate: initial?.endDate || '',
    endTime: initial?.endTime || '',
    // shared
    confirmationNumber: initial?.confirmationNumber || '',
    address: initial?.address || '',
    notes: initial?.notes || '',
    // flight/train
    origin: initial?.origin || '',
    destination: initial?.destination || '',
    class: initial?.class || '',
    seat: initial?.seat || '',
    bookingCode: initial?.bookingCode || '',
    bookingCode2: initial?.bookingCode2 || '',
    layoverCity: initial?.layoverCity || '',
    layoverDuration: initial?.layoverDuration || '',
    layoverDepartTime: initial?.layoverDepartTime || '',
    // hotel
    hotelName: initial?.hotelName || '',
    checkinTime: initial?.checkinTime || '',
    checkoutTime: initial?.checkoutTime || '',
    bookedThrough: initial?.bookedThrough || '',
    // car
    rentalCompany: initial?.rentalCompany || initial?.rentalName || '',
    pickupCity: initial?.pickupCity || '',
    dropoffCity: initial?.dropoffCity || '',
    dropoffAddress: initial?.dropoffAddress || '',
    // activity icon
    iconEmoji: initial?.iconEmoji || defaultActivityEmoji,
    // flags
    allDay: !!initial?.allDay,
    exclude: !!initial?.exclude,
    mapsUrl: initial?.mapsUrl || '',
  });
  useEffect(()=>{ setForm((f:any)=>({...f,type})); },[type]);

  const label=(t:string)=>(<div style={{ fontSize:12, color:'#6b7280', marginBottom:4 }}>{t}</div>);
  const row=(children:any)=>(<div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8 }}>{children}</div>);
  const spanDate=(val?:string,key?:string)=>(<span onClick={()=> setPicker({key: key!})} style={{ padding:'8px 10px', border:'1px solid #e5e7eb', borderRadius:8, cursor:'pointer', background:'#fff', minHeight:36, display:'inline-flex', alignItems:'center' }}>{val? new Date(val).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}):'Select date'}</span>);

  const save=()=>{ if(!type) return; onSave({...form,type}); };
  const minISO=(key:string)=>{ if(!tripStart) return undefined; if(key.includes('end') && form.startDate) return form.startDate; return tripStart; };
  const maxISO=()=> (tripEnd || undefined);

  return (
    <div>
      {!initial?.id && (
        <div style={{ display:'flex', gap:8, marginBottom:12 }}>
          <select aria-label="Booking type" value={type} onChange={e=> setType((e.target as HTMLSelectElement).value)} style={{ ...styles.input, width:220 }}>
            <option value="">Select Booking Type</option>
            <option value="flight">Flight</option>
            <option value="train">Train</option>
            <option value="hotel">Hotel</option>
            <option value="car">Car</option>
            <option value="activity">Activity</option>
            <option value="tickets">Other Tickets</option>
          </select>
        </div>
      )}

      {type==='' ? null : (
        <>
          {type==='activity' || type==='tickets' ? (
            <>
              {label(type==='activity'? 'Activity Name':'Ticket Name')}
              <input style={styles.input} value={form.title} onChange={e=> setForm((f:any)=>({...f,title:(e.target as HTMLInputElement).value}))} />
              {type==='activity' && (
                <div style={{ marginTop:8 }}>
                  {label('Select Icon')}
                  <select style={styles.input} value={form.iconEmoji} onChange={e=> setForm((f:any)=>({...f, iconEmoji:(e.target as HTMLSelectElement).value}))}>
                    {ACTIVITY_ICON_CHOICES.map(opt=> (<option key={opt.value} value={opt.value}>{opt.label}</option>))}
                  </select>
                </div>
              )}
              <div style={{ height:8 }} />
              {row(<>
                <div>
                  {label('Start date')}{spanDate(form.startDate,'startDate')}
                </div>
                <div>
                  {label('End date')}{spanDate(form.endDate,'endDate')}
                </div>
              </>)}
              <div style={{ height:8 }} />
              {row(<>
                <div>
                  <label style={{ display:'inline-flex', alignItems:'center', gap:6 }}>
                    <input type="checkbox" checked={form.allDay} onChange={e=> setForm((f:any)=>({...f,allDay:(e.target as HTMLInputElement).checked}))} /> All day
                  </label>
                </div>
                <div>
                  {label('City (optional)')}<input style={styles.input} value={form.city} onChange={e=> setForm((f:any)=>({...f,city:(e.target as HTMLInputElement).value}))} />
                </div>
              </>)}
              {!form.allDay && row(<>
                <TimeInput value={form.startTime} onChange={(v)=> setForm((f:any)=>({...f,startTime:v}))} labelText="Start time" clock24={clock24} />
                <TimeInput value={form.endTime} onChange={(v)=> setForm((f:any)=>({...f,endTime:v}))} labelText="End time (optional)" clock24={clock24} />
              </>)}
              <div style={{ height:8 }} />
              {row(<>
                <div>{label('Confirmation Number (optional)')}<input style={styles.input} value={form.confirmationNumber} onChange={e=> setForm((f:any)=>({...f,confirmationNumber:(e.target as HTMLInputElement).value}))} /></div>
                <div>{label('Address (optional)')}<input style={styles.input} value={form.address} onChange={e=> setForm((f:any)=>({...f,address:(e.target as HTMLInputElement).value}))} /></div>
              </>)}
            </>
          ) : null}

          {type==='flight' && (<>
            {label('Departure')}
            {row(<>
              <div>
                {label('From (city/airport)')}<input style={styles.input} value={form.origin} onChange={e=> setForm((f:any)=>({...f,origin:(e.target as HTMLInputElement).value}))} />
              </div>
              <div>{label('Date')}{spanDate(form.startDate,'startDate')}</div>
            </>)}
            {row(<>
              <TimeInput value={form.startTime} onChange={(v)=> setForm((f:any)=>({...f,startTime:v}))} labelText="Time" clock24={clock24} />
              <div>{label('Class (optional)')}<input style={styles.input} value={form.class} onChange={e=> setForm((f:any)=>({...f,class:(e.target as HTMLInputElement).value}))} /></div>
            </>)}
            <div style={{ height:8 }} />
            {label('Arrival')}
            {row(<>
              <div>{label('To (city/airport)')}<input style={styles.input} value={form.destination} onChange={e=> setForm((f:any)=>({...f,destination:(e.target as HTMLInputElement).value}))} /></div>
              <div>{label('Date')}{spanDate(form.endDate,'endDate')}</div>
            </>)}
            {row(<>
              <TimeInput value={form.endTime} onChange={(v)=> setForm((f:any)=>({...f,endTime:v}))} labelText="Time" clock24={clock24} />
              <div>{label('Seat (optional)')}<input style={styles.input} value={form.seat} onChange={e=> setForm((f:any)=>({...f,seat:(e.target as HTMLInputElement).value}))} /></div>
            </>)}
            {row(<>
              <div>{label('Booking Code')}<input style={styles.input} value={form.bookingCode} onChange={e=> setForm((f:any)=>({...f,bookingCode:(e.target as HTMLInputElement).value}))} /></div>
              <div>{label('Second Booking Code (optional)')}<input style={styles.input} value={form.bookingCode2} onChange={e=> setForm((f:any)=>({...f,bookingCode2:(e.target as HTMLInputElement).value}))} /></div>
            </>)}
            {row(<>
              <div>{label('Layover city (optional)')}<input style={styles.input} value={form.layoverCity} onChange={e=> setForm((f:any)=>({...f,layoverCity:(e.target as HTMLInputElement).value}))} /></div>
              <div>{label('Layover duration (optional)')}<input style={styles.input} value={form.layoverDuration} onChange={e=> setForm((f:any)=>({...f,layoverDuration:(e.target as HTMLInputElement).value}))} /></div>
            </>)}
            {row(<>
              <TimeInput value={form.layoverDepartTime} onChange={(v)=> setForm((f:any)=>({...f,layoverDepartTime:v}))} labelText="Layover depart time (optional)" clock24={clock24} />
              <div></div>
            </>)}
          </>)}

          {type==='train' && (<>
            {label('Route')}
            {row(<>
              <div>{label('From')}<input style={styles.input} value={form.origin} onChange={e=> setForm((f:any)=>({...f,origin:(e.target as HTMLInputElement).value}))} /></div>
              <div>{label('To')}<input style={styles.input} value={form.destination} onChange={e=> setForm((f:any)=>({...f,destination:(e.target as HTMLInputElement).value}))} /></div>
            </>)}
            {row(<>
              <div>{label('Departure date')}{spanDate(form.startDate,'startDate')}</div>
              <TimeInput value={form.startTime} onChange={(v)=> setForm((f:any)=>({...f,startTime:v}))} labelText="Departure time" clock24={clock24} />
            </>)}
            {row(<>
              <div>{label('Arrival date')}{spanDate(form.endDate,'endDate')}</div>
              <TimeInput value={form.endTime} onChange={(v)=> setForm((f:any)=>({...f,endTime:v}))} labelText="Arrival time" clock24={clock24} />
            </>)}
            {row(<>
              <div>{label('Confirmation Number (optional)')}<input style={styles.input} value={form.confirmationNumber} onChange={e=> setForm((f:any)=>({...f,confirmationNumber:(e.target as HTMLInputElement).value}))} /></div>
              <div>{label('Address (optional)')}<input style={styles.input} value={form.address} onChange={e=> setForm((f:any)=>({...f,address:(e.target as HTMLInputElement).value}))} /></div>
            </>)}
          </>)}

          {type==='hotel' && (<>
            {label('Hotel Name')}<input style={styles.input} value={form.hotelName} onChange={e=> setForm((f:any)=>({...f,hotelName:(e.target as HTMLInputElement).value}))} />
            <div style={{ height:8 }} />
            {row(<>
              <div>{label('City')}<input style={styles.input} value={form.city} onChange={e=> setForm((f:any)=>({...f,city:(e.target as HTMLInputElement).value}))} /></div>
              <div>{label('Address (optional)')}<input style={styles.input} value={form.address} onChange={e=> setForm((f:any)=>({...f,address:(e.target as HTMLInputElement).value}))} /></div>
            </>)}
            {row(<>
              <div>{label('Check-in date')}{spanDate(form.startDate,'startDate')}</div>
              <div>{label('Check-out date')}{spanDate(form.endDate,'endDate')}</div>
            </>)}
            {row(<>
              <TimeInput value={form.checkinTime} onChange={(v)=> setForm((f:any)=>({...f,checkinTime:v}))} labelText="Check-in Time (optional)" clock24={clock24} />
              <TimeInput value={form.checkoutTime} onChange={(v)=> setForm((f:any)=>({...f,checkoutTime:v}))} labelText="Check-out Time (optional)" clock24={clock24} />
            </>)}
            {row(<>
              <div>{label('Confirmation Number (optional)')}<input style={styles.input} value={form.confirmationNumber} onChange={e=> setForm((f:any)=>({...f,confirmationNumber:(e.target as HTMLInputElement).value}))} /></div>
              <div>{label('Booked Through (optional)')}<input style={styles.input} value={form.bookedThrough} onChange={e=> setForm((f:any)=>({...f,bookedThrough:(e.target as HTMLInputElement).value}))} /></div>
            </>)}
          </>)}

          {type==='car' && (<>
            {label('Rental Name')}<input style={styles.input} value={form.rentalCompany} onChange={e=> setForm((f:any)=>({...f,rentalCompany:(e.target as HTMLInputElement).value}))} />
            <div style={{ height:8 }} />
            {row(<>
              <div>{label('Booked through (optional)')}<input style={styles.input} value={form.bookedThrough} onChange={e=> setForm((f:any)=>({...f,bookedThrough:(e.target as HTMLInputElement).value}))} /></div>
              <div>{label('Confirmation Number (optional)')}<input style={styles.input} value={form.confirmationNumber} onChange={e=> setForm((f:any)=>({...f,confirmationNumber:(e.target as HTMLInputElement).value}))} /></div>
            </>)}
            {row(<>
              <div>{label('Pickup city')}<input style={styles.input} value={form.pickupCity} onChange={e=> setForm((f:any)=>({...f,pickupCity:(e.target as HTMLInputElement).value}))} /></div>
              <div>{label('Address (optional)')}<input style={styles.input} value={form.address} onChange={e=> setForm((f:any)=>({...f,address:(e.target as HTMLInputElement).value}))} /></div>
            </>)}
            {row(<>
              <div>{label('Pickup date')}{spanDate(form.startDate,'startDate')}</div>
              <TimeInput value={form.startTime} onChange={(v)=> setForm((f:any)=>({...f,startTime:v}))} labelText="Pickup time" clock24={clock24} />
            </>)}
            {row(<>
              <div>{label('Dropoff date')}{spanDate(form.endDate,'endDate')}</div>
              <TimeInput value={form.endTime} onChange={(v)=> setForm((f:any)=>({...f,endTime:v}))} labelText="Dropoff time" clock24={clock24} />
            </>)}
            {row(<>
              <div>{label('Dropoff city (optional)')}<input style={styles.input} value={form.dropoffCity} onChange={e=> setForm((f:any)=>({...f,dropoffCity:(e.target as HTMLInputElement).value}))} /></div>
              <div>{label('Dropoff address (optional)')}<input style={styles.input} value={form.dropoffAddress} onChange={e=> setForm((f:any)=>({...f,dropoffAddress:(e.target as HTMLInputElement).value}))} /></div>
            </>)}
          </>)}

          <div style={{ height:8 }} />
          {label('Google Maps link (optional)')}<input style={styles.input} value={form.mapsUrl} onChange={e=> setForm((f:any)=>({...f,mapsUrl:(e.target as HTMLInputElement).value}))} />

          <div style={{ marginTop:8 }}>
            {label('Notes')}
            <textarea value={form.notes} onChange={e=> setForm((f:any)=>({...f, notes:(e.target as HTMLTextAreaElement).value.slice(0,500)}))} rows={Math.max(3, Math.min(8, Math.ceil((form.notes||'').length/60)))} style={{ width:'100%', padding:8, border:'1px solid #e5e7eb', borderRadius:8, resize:'vertical' }} maxLength={500} />
          </div>

          <div style={{ marginTop:8, display:'flex', alignItems:'center', gap:8 }}>
            <label style={{ display:'inline-flex', alignItems:'center', gap:6 }}>
              <input type="checkbox" checked={form.exclude} onChange={e=> setForm((f:any)=>({...f,exclude:(e.target as HTMLInputElement).checked}))} />
              Exclude from Trip and Day Views
            </label>
          </div>

          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginTop:12 }}>
            {initial?.id && (!confirmDel ? (
              <button onClick={()=> setConfirmDel(true)} style={{ background:'transparent', border:'none', color:'#b91c1c', fontWeight:700, cursor:'pointer' }}>Delete Booking</button>
            ) : (
              <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                <span>Delete this booking?</span>
                <button style={styles.btnGhost} onClick={()=> setConfirmDel(false)}>Cancel</button>
                <button style={styles.btn} onClick={()=> onDelete && onDelete(initial.id)}>Confirm</button>
              </div>
            ))}
            <div style={{ marginLeft:'auto' }}>
              <button style={styles.btn} onClick={save}>{initial?.id? 'Save Changes':'Create Booking'}</button>
            </div>
          </div>
        </>
      )}

      {picker && (
        <DatePicker initialISO={form[picker.key]} fallbackMonth={picker.key.includes('end') ? (form.startDate || tripStart) : (form.startDate || tripStart)} minISO={minISO(picker.key)} maxISO={maxISO()} onSelect={(iso)=> setForm((f:any)=>({ ...f, [picker.key]: iso, ...(picker.key==='startDate' && !f.endDate ? { endDate: iso } : {}) }))} onClose={()=> setPicker(null)} />
      )}
    </div>
  );
}

// ============================== Trip / Day / List ==============================
const within=(dateISO?:string,startISO?:string,endISO?:string)=> !!(dateISO&&startISO&&endISO) && (dateISO>=startISO && dateISO<=endISO);
const typeOrder:Record<string,number> = { hotel:0, car:1, flight:2, train:3, activity:4, tickets:5 };

function TripGrid({ tripStart, tripEnd, allDays, citiesByDate, bookings, clock24, onEdit, onOpenDay }:{tripStart?:string,tripEnd?:string,allDays:Date[],citiesByDate:Map<string,string[]>,bookings:any[],clock24:boolean,onEdit:(id:number)=>void,onOpenDay:(iso:string)=>void}){
  if(!tripStart||!tripEnd) return (<div style={{ fontWeight:700, marginBottom:6 }}>Select start and end dates to see trip schedule.</div>);

  const itemsForDay = (dayISO:string) => {
    const items:{id:number,type:string,jsx:JSX.Element,order:number}[] = [];
    (bookings||[]).forEach(b=>{
      if(b.exclude) return;
      if(b.type==='hotel'){
        if(b.startDate && b.endDate && dayISO>=b.startDate && dayISO<b.endDate){
          items.push({ id:b.id, type:'hotel', order:typeOrder.hotel, jsx:(
            <button style={styles.tripLineBtn} onClick={()=> onEdit(b.id)}>
              <span style={styles.tripIcon}><Icon.hotel /></span>
              <span>{b.hotelName||'Hotel'}{b.city?` — ${b.city}`:''}</span>
            </button>
          )});
        }
      } else if(b.type==='car'){
        if(within(dayISO,b.startDate,b.endDate)){
          const isStart = dayISO===b.startDate; const isEnd = dayISO===b.endDate; const time = isStart? b.startTime : (isEnd? b.endTime : '');
          items.push({ id:b.id, type:'car', order:typeOrder.car, jsx:(
            <button style={styles.tripLineBtn} onClick={()=> onEdit(b.id)}>
              <span style={styles.tripIcon}><Icon.car /></span>
              <span>{b.rentalCompany||'Car'}{time?` ${isStart? 'Pickup':'Dropoff'} ${fmtTime(time,clock24)}`:''}</span>
            </button>
          )});
        }
      } else if(b.type==='flight'){
        if(dayISO===b.startDate){ items.push({ id:b.id, type:'flight', order:typeOrder.flight, jsx:(
          <button style={styles.tripLineBtn} onClick={()=> onEdit(b.id)}>
            <span style={styles.tripIcon}><Icon.planeUp /></span>
            <span>{b.origin||''} {fmtTime(b.startTime,clock24)} →</span>
          </button>
        )}); }
        if(dayISO===b.endDate){ items.push({ id:b.id, type:'flight', order:typeOrder.flight, jsx:(
          <button style={styles.tripLineBtn} onClick={()=> onEdit(b.id)}>
            <span style={styles.tripIcon}><Icon.planeDown /></span>
            <span>→ {b.destination||''} {fmtTime(b.endTime,clock24)}</span>
          </button>
        )}); }
      } else if(b.type==='train'){
        const sameDay = b.startDate && b.endDate && b.startDate===b.endDate && dayISO===b.startDate;
        if(sameDay){
          items.push({ id:b.id, type:'train', order:typeOrder.train, jsx:(
            <button style={styles.tripLineBtn} onClick={()=> onEdit(b.id)}>
              <span style={styles.tripIcon}><Icon.train /></span>
              <span>{b.origin||''}{b.startTime?` ${fmtTime(b.startTime,clock24)}`:''} → {b.destination||''}{b.endTime?` ${fmtTime(b.endTime,clock24)}`:''}</span>
            </button>
          )});
        } else {
          if(dayISO===b.startDate){ items.push({ id:b.id, type:'train', order:typeOrder.train, jsx:(
            <button style={styles.tripLineBtn} onClick={()=> onEdit(b.id)}>
              <span style={styles.tripIcon}><Icon.train /></span>
              <span>{b.origin||''}{b.startTime?` ${fmtTime(b.startTime,clock24)}`:''} →</span>
            </button>
          )}); }
          if(dayISO===b.endDate){ items.push({ id:b.id, type:'train', order:typeOrder.train, jsx:(
            <button style={styles.tripLineBtn} onClick={()=> onEdit(b.id)}>
              <span style={styles.tripIcon}><Icon.train /></span>
              <span>→ {b.destination||''}{b.endTime?` ${fmtTime(b.endTime,clock24)}`:''}</span>
            </button>
          )}); }
        }
      } else if(b.type==='activity'){
        const s=b.startDate, e=b.endDate||b.startDate; if(s && e && within(dayISO,s,e)){
          items.push({ id:b.id, type:'activity', order:typeOrder.activity, jsx:(
            <button style={styles.tripLineBtn} onClick={()=> onEdit(b.id)}>
              <span style={styles.tripIcon}><Icon.activityEmoji emoji={b.iconEmoji || defaultActivityEmoji} /></span>
              <span>{b.title||'Activity'}{(dayISO===s && b.startTime)?` ${fmtTime(b.startTime,clock24)}`:''}</span>
            </button>
          )});
        }
      } else if(b.type==='tickets'){
        const s=b.startDate, e=b.endDate||b.startDate; if(s && e && within(dayISO,s,e)){
          items.push({ id:b.id, type:'tickets', order:typeOrder.tickets, jsx:(
            <button style={styles.tripLineBtn} onClick={()=> onEdit(b.id)}>
              <span style={styles.tripIcon}><Icon.ticket /></span>
              <span>{b.title||'Ticket'}</span>
            </button>
          )});
        }
      }
    });
    return items.sort((a,b)=> a.order-b.order).map(x=> x.jsx);
  };

  return (
    <div>
      {Array.from({length:Math.ceil(allDays.length/7)},(_,wi)=> allDays.slice(wi*7,wi*7+7)).map((week,wi)=> (
        <div key={wi} style={{ ...styles.grid7, marginBottom:8 }}>
          {week.map(d=>{
            const k=fmtDateKey(d);
            const inTrip = d>=new Date(tripStart+'T00:00') && d<=new Date(tripEnd+'T00:00');
            const dayStyle = inTrip? styles.dayCell: styles.dayCellGray;
            const cityNames = citiesByDate.get(k)||[];
            return (
              <div key={d.toISOString()} style={dayStyle}>
                <div style={styles.tripDate} onClick={()=> onOpenDay(k)}>
                  {d.toLocaleDateString(undefined,{weekday:'short'})} {d.toLocaleDateString(undefined,{month:'short'})} {pad(d.getDate())}
                </div>
                <div style={styles.tripCity}>{cityNames.length? cityNames.join('/') : ''}</div>
                <div style={styles.tripLinesWrap}>{itemsForDay(k)}</div>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

function DayView({ dayCursor, setDayCursor, bookings, clock24, onEdit, citiesByDate }:{dayCursor?:string,setDayCursor:(iso:string)=>void,bookings:any[],clock24:boolean,onEdit:(id:number)=>void,citiesByDate:Map<string,string[]>}){
  if(!dayCursor) return null as any; const d=new Date(dayCursor+'T00:00');
  const go=(delta:number)=>{ const x=new Date(d); x.setDate(x.getDate()+delta); setDayCursor(toISO(x)); };
  const dayISO=toISO(d);

  const allDayItems:JSX.Element[]=[]; const timed:{id:number, time:string, jsx:JSX.Element}[]=[];
  (bookings||[]).forEach(b=>{
    if(b.exclude) return;
    if(b.type==='hotel'){
      if(b.startDate && b.endDate){
        if(dayISO>=b.startDate && dayISO<b.endDate){
          allDayItems.push(
            <button key={`h${b.id}`} style={styles.tripLineBtn} onClick={()=> onEdit(b.id)}>
              <span style={styles.tripIcon}><Icon.hotel/></span>
              <span>{b.hotelName||'Hotel'}</span>
            </button>
          );
          if(dayISO===b.startDate && b.checkinTime){ timed.push({ id:b.id, time:b.checkinTime, jsx:(
            <button key={`hc${b.id}`} style={styles.tripLineBtn} onClick={()=> onEdit(b.id)}>
              <span style={styles.tripIcon}><Icon.hotel/></span>
              <span>{(b.hotelName||'Hotel')} Check-in {fmtTime(b.checkinTime,clock24)}</span>
            </button>
          ) }); }
        }
        if(dayISO===b.endDate){
          const t=b.checkoutTime || '11:00';
          timed.push({ id:b.id, time:t, jsx:(
            <button key={`ho${b.id}`} style={styles.tripLineBtn} onClick={()=> onEdit(b.id)}>
              <span style={styles.tripIcon}><Icon.hotel/></span>
              <span>{(b.hotelName||'Hotel')} Check-out {fmtTime(t,clock24)}</span>
            </button>
          ) });
        }
      }
    } else if(b.type==='car'){
      if(within(dayISO,b.startDate,b.endDate)){
        const isStart = dayISO===b.startDate; const isEnd= dayISO===b.endDate;
        if(isStart||isEnd){ timed.push({ id:b.id, time:isStart? b.startTime : b.endTime, jsx:(
          <button key={`c${b.id}`} style={styles.tripLineBtn} onClick={()=> onEdit(b.id)}>
            <span style={styles.tripIcon}><Icon.car/></span>
            <span>{b.rentalCompany||'Car'} {isStart? 'Pickup':'Dropoff'} {fmtTime(isStart? b.startTime : b.endTime, clock24)}</span>
          </button>
        ) }); }
        else { allDayItems.push(
          <button key={`c${b.id}`} style={styles.tripLineBtn} onClick={()=> onEdit(b.id)}>
            <span style={styles.tripIcon}><Icon.car/></span>
            <span>{b.rentalCompany||'Car'}</span>
          </button>
        ); }
      }
    } else if(b.type==='flight' || b.type==='train'){
      if(b.type==='train' && b.startDate===dayISO && b.endDate===dayISO){
        timed.push({ id:b.id, time:b.startTime||'00:00', jsx:(
          <button key={'tr'+b.id} style={styles.tripLineBtn} onClick={()=> onEdit(b.id)}>
            <span style={styles.tripIcon}><Icon.train/></span>
            <span>{b.origin||''}{b.startTime?` ${fmtTime(b.startTime,clock24)}`:''} → {b.destination||''}{b.endTime?` ${fmtTime(b.endTime,clock24)}`:''}</span>
          </button>
        )});
      } else {
        if(dayISO===b.startDate) timed.push({ id:b.id, time:b.startTime, jsx:(
          <button key={'d'+b.id} style={styles.tripLineBtn} onClick={()=> onEdit(b.id)}>
            <span style={styles.tripIcon}>{b.type==='flight'? <Icon.planeUp/>:<Icon.train/>}</span>
            <span>{b.origin||''}{b.startTime?` ${fmtTime(b.startTime,clock24)}`:''} →</span>
          </button>
        ) });
        if(dayISO===b.endDate)   timed.push({ id:b.id, time:b.endTime, jsx:(
          <button key={'a'+b.id} style={styles.tripLineBtn} onClick={()=> onEdit(b.id)}>
            <span style={styles.tripIcon}>{b.type==='flight'? <Icon.planeDown/>:<Icon.train/>}</span>
            <span>→ {b.destination||''}{b.endTime?` ${fmtTime(b.endTime,clock24)}`:''}</span>
          </button>
        ) });
      }
    } else if(b.type==='activity'){
      const s=b.startDate, e=b.endDate||b.startDate; if(s && e && within(dayISO,s,e)){
        if(b.allDay){ allDayItems.push(
          <button key={`act${b.id}`} style={styles.tripLineBtn} onClick={()=> onEdit(b.id)}>
            <span style={styles.tripIcon}><Icon.activityEmoji emoji={b.iconEmoji || defaultActivityEmoji} /></span>
            <span>{b.title||'Activity'}</span>
          </button>
        ); }
        else { timed.push({ id:b.id, time:b.startTime||'00:00', jsx:(
          <button key={`act${b.id}`} style={styles.tripLineBtn} onClick={()=> onEdit(b.id)}>
            <span style={styles.tripIcon}><Icon.activityEmoji emoji={b.iconEmoji || defaultActivityEmoji} /></span>
            <span>{b.title||'Activity'} {fmtTime(b.startTime,clock24)}{b.endTime && `–${fmtTime(b.endTime,clock24)}`}</span>
          </button>
        ) }); }
      }
    } else if(b.type==='tickets'){
      const s=b.startDate, e=b.endDate||b.startDate; if(s && e && within(dayISO,s,e)){
        allDayItems.push(
          <button key={`t${b.id}`} style={styles.tripLineBtn} onClick={()=> onEdit(b.id)}>
            <span style={styles.tripIcon}><Icon.ticket/></span>
            <span>{b.title||'Ticket'}</span>
          </button>
        );
      }
    }
  });
  timed.sort((a,b)=> (a.time||'').localeCompare(b.time||''));

  const hours = Array.from({length:17}, (_,i)=> i+7);
  const groups:Record<string,JSX.Element[]> = {};
  hours.forEach(h=>{ const key=pad(h)+':00'; groups[key]=[]; });
  timed.forEach(t=>{ const hm=parseHM(t.time)||{h:7,m:0}; const slot=pad(hm.h)+':00'; (groups[slot]||(groups[slot]=[])).push(t.jsx); });

  const cityLine = (citiesByDate.get(dayISO)||[]).join('/');

  return (
    <div>
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:8 }}>
        <button style={styles.btnGhost} onClick={()=>go(-1)}>{'<'}</button>
        <div style={{ textAlign:'center' }}>
          <div style={{ fontWeight:800 }}>{d.toLocaleDateString(undefined,{ weekday:'long', month:'long', day:'numeric', year:'numeric' })}</div>
          {cityLine && (<div style={{ fontWeight:700 }}>{cityLine}</div>)}
        </div>
        <button style={styles.btnGhost} onClick={()=>go(1)}>{'>'}</button>
      </div>

      {allDayItems.length>0 && (<div style={{ marginBottom:8 }}>{allDayItems.map((el,idx)=>(<div key={idx} style={{ fontWeight:600 }}>{el}</div>))}</div>)}

      <div>
        {hours.map(h=>{
          const key=pad(h)+':00';
          return (
            <div key={key} style={{ display:'grid', gridTemplateColumns:'70px 1fr', gap:8, alignItems:'center', padding:'6px 0', borderTop:'1px dashed #eee' }}>
              <div style={{ color:'#6b7280' }}>{clock24? key : fmtTime(key, false)}</div>
              <div>{(groups[key]&&groups[key].length)? groups[key].map((el,idx)=>(<div key={idx}>{el}</div>)) : <span style={{ color:'#9ca3af' }}>—</span>}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ListView({ bookings, clock24, onEdit }:{bookings:any[],clock24:boolean,onEdit:(id:number)=>void}){
  const items=(bookings||[]).slice().sort((a:any,b:any)=> (a.startDate||'').localeCompare(b.startDate||''));

  const rangeText = (b:any) => {
    const s=b.startDate, e=b.endDate||b.startDate; if(!s) return '';
    const same = e===s;
    const sText = new Date(s+'T00:00').toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'});
    const eText = new Date(e+'T00:00').toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'});

    if(b.type==='hotel'){
      const ci=b.checkinTime, co=b.checkoutTime;
      if(same){ return `${sText}  ${ci?`Check-in ${fmtTime(ci,clock24)}`:''}${(ci&&co)?' – ':''}${co?`Check-out ${fmtTime(co,clock24)}`:''}`.trim(); }
      return `${sText}${ci?` Check-in ${fmtTime(ci,clock24)}`:''} → ${eText}${co?` Check-out ${fmtTime(co,clock24)}`:''}`.trim();
    }
    if(b.type==='car'){
      const pu=b.startTime, rt=b.endTime;
      if(same){ return `${sText}  ${pu?`Pickup ${fmtTime(pu,clock24)}`:''}${(pu&&rt)?' – ':''}${rt?`Return ${fmtTime(rt,clock24)}`:''}`.trim(); }
      return `${sText}${pu?` Pickup ${fmtTime(pu,clock24)}`:''} → ${eText}${rt?` Return ${fmtTime(rt,clock24)}`:''}`.trim();
    }

    const times = (()=> ({ st:b.startTime, et:b.endTime }))();
    const timePair = (st?:string, et?:string) => { if(!st && !et) return ''; if(same) return `${fmtTime(st||'',clock24)}–${fmtTime(et||'',clock24)}`; return `${fmtTime(st||'',clock24)} → ${fmtTime(et||'',clock24)}`; };

    if(same){ return `${sText}  ${timePair(times.st,times.et)}`.trim(); } else { return `${sText} ${fmtTime(times.st||'',clock24)} → ${eText} ${fmtTime(times.et||'',clock24)}`.trim(); }
  };

  return (
    <div>
      {items.length===0 && (<div style={{ color:'#6b7280' }}>No bookings yet.</div>)}
      {items.map((b:any)=>{
        let line:JSX.Element = <></>;
        if(b.type==='flight') line=(<><span style={styles.tripIcon}><Icon.planeUp/></span> <span>Flight: {b.origin||''} {fmtTime(b.startTime,clock24)} → {b.destination||''} {fmtTime(b.endTime,clock24)}</span></>);
        else if(b.type==='train') line=(<><span style={styles.tripIcon}><Icon.train/></span> <span>Train: {b.origin||''} {fmtTime(b.startTime,clock24)} → {b.destination||''} {fmtTime(b.endTime,clock24)}</span></>);
        else if(b.type==='hotel') line=(<><span style={styles.tripIcon}><Icon.hotel/></span> <span>{b.hotelName||'Hotel'}{b.city?`, ${b.city}`:''}</span></>);
        else if(b.type==='car') line=(<><span style={styles.tripIcon}><Icon.car/></span> <span>{b.rentalCompany||'Car'}</span></>);
        else if(b.type==='activity') line=(<><span style={styles.tripIcon}><Icon.activityEmoji emoji={b.iconEmoji || defaultActivityEmoji} /></span> <span>{b.title||'Activity'}{b.city?` — ${b.city}`:''}{b.startTime?` ${fmtTime(b.startTime,clock24)}`:''}</span></>);
        else if(b.type==='tickets') line=(<><span style={styles.tripIcon}><Icon.ticket/></span> <span>{b.title||'Ticket'}</span></>);

        return (
          <button key={b.id} onClick={()=> onEdit(b.id)} style={{ padding:8, border:'1px solid #e5e7eb', borderRadius:8, background:'#fff', marginBottom:8, display:'block', width:'100%', textAlign:'left', cursor:'pointer' }}>
            <div style={{ fontWeight:600, fontSize:14, display:'grid', gridTemplateColumns:'16px 1fr', columnGap:6, alignItems:'center' }}>{line}</div>
            <div style={{ fontSize:12, color:'#6b7280' }}>{rangeText(b)}</div>
          </button>
        );
      })}
    </div>
  );
}

// ============================== App ==============================
export default function App(){
  const [currentTab,setCurrentTab]=useState<'trip'|'list'|'day'>('trip');
  const [dayCursor,setDayCursor]=useState<string>('');
  const [tripName,setTripName]=useState(()=>{ try{ return JSON.parse(localStorage.getItem(LS_TRIP)||'{}').name || '' }catch{ return '' } });
  const [tripStart,setTripStart]=useState(()=>{ try{ return JSON.parse(localStorage.getItem(LS_TRIP)||'{}').start || '' }catch{ return '' } });
  const [tripEnd,setTripEnd]=useState(()=>{ try{ return JSON.parse(localStorage.getItem(LS_TRIP)||'{}').end || '' }catch{ return '' } });
  const [tripNotes,setTripNotes]=useState(()=>{ try{ return JSON.parse(localStorage.getItem(LS_TRIP)||'{}').notes || '' }catch{ return '' } });
  const [notesDraft,setNotesDraft]=useState<string>('');
  const [cities,setCities]=useState<any[]>(()=>{ try{ return JSON.parse(localStorage.getItem(LS_CITIES)||'[]') }catch{ return [] } });
  const [bookings,setBookings]=useState<any[]>(()=>{ try{ return JSON.parse(localStorage.getItem(LS_BOOKINGS)||'[]') }catch{ return [] } });
  const [clock24,setClock24]=useState<boolean>(()=>{ try{ return !!JSON.parse(localStorage.getItem(LS_TRIP)||'{}').clock24 }catch{ return false } });
  const [editingName,setEditingName]=useState(false);
  const [showForm,setShowForm]=useState(false);
  const [editing,setEditing]=useState<any|null>(null);
  const [showCities,setShowCities]=useState(false);
  const [confirmClear,setConfirmClear]=useState(false);
  const [openPicker,setOpenPicker]=useState<'start'|'end'|null>(null);
  const [showTrips,setShowTrips]=useState(false);
  const [tripsTick,setTripsTick]=useState(0);
  const [confirmTripDelId, setConfirmTripDelId] = useState<number|null>(null);
  const [tripId,setTripId]=useState<number>(()=>{ try{ const v=JSON.parse(localStorage.getItem(LS_TRIP)||'{}'); return v._id || Date.now(); }catch{ return Date.now(); } });
  const [printing,setPrinting] = useState(false);
  const exportPDF = () => { setPrinting(true); setTimeout(()=>{ try{ window.print(); }catch{} setPrinting(false); }, 100); };
  useEffect(()=>{ const id='print-css'; if(document.getElementById(id)) return; const s=document.createElement('style'); s.id=id; s.textContent = `@media print{ .app-root > * { display:none !important; } .app-root .print-root{ display:block !important; } .print-section{ page-break-after:always; } body{ background:#fff; } } @media screen{ .app-root .print-root{ display:none; } }`; document.head.appendChild(s); },[]);

  useEffect(()=>{ setNotesDraft(tripNotes); },[tripNotes]);

  useEffect(()=>{ localStorage.setItem(LS_CITIES, JSON.stringify(cities)); },[cities]);
  useEffect(()=>{ localStorage.setItem(LS_BOOKINGS, JSON.stringify(bookings)); },[bookings]);
  // Autosave current trip and upsert into trips library
  useEffect(()=>{
    try{
      const id = tripId || Date.now(); if(!tripId) setTripId(id);
      const payload = { name:tripName, start:tripStart, end:tripEnd, clock24, notes: tripNotes, _id:id };
      localStorage.setItem(LS_TRIP, JSON.stringify(payload));
      const raw = localStorage.getItem(LS_TRIPS); let list:any[] = raw? JSON.parse(raw): [];
      if(!Array.isArray(list)) list=[];
      const entry = { id, name:(tripName||'Untitled Trip'), savedAt: Date.now(), data: { trip:{ name:tripName, start:tripStart, end:tripEnd, clock24, notes: tripNotes }, cities, bookings } };
      const idx = list.findIndex((t:any)=> t.id===id);
      if(idx>=0) list[idx]=entry; else list.unshift(entry);
      localStorage.setItem(LS_TRIPS, JSON.stringify(list));
    }catch{}
  },[tripName,tripStart,tripEnd,tripNotes,clock24,cities,bookings]);

  const allDays=useMemo(()=>{ if(!tripStart||!tripEnd) return [] as Date[]; const s=new Date(tripStart+'T00:00'); const e=new Date(tripEnd+'T00:00'); return eachDay(startOfWeekMon(s), addDays(startOfWeekMon(e),6)); },[tripStart,tripEnd]);
  const citiesByDate=useMemo(()=>{ const map=new Map<string,string[]>(); (cities||[]).forEach((c:any)=>{ if(!c.start||!c.end) return; const s=new Date(c.start+'T00:00'); const e=new Date(c.end+'T00:00'); for(const d of eachDay(s,e)){ const k=fmtDateKey(d); const arr=map.get(k)||[]; if(!arr.includes(c.name)) arr.push(c.name); map.set(k,arr);} }); return map; },[cities]);

  const openEdit = (id:number) => { const b=bookings.find(x=> x.id===id); if(b){ setEditing(b); setShowForm(true); } };
  const saveBooking = (b:any) => { if(b.id){ setBookings(prev=> prev.map(x=> x.id===b.id? b : x)); } else { setBookings(prev=> [...prev, { ...b, id: Date.now() }]); } setShowForm(false); setEditing(null); };
  const deleteBooking = (id:number) => { setBookings(prev=> prev.filter(x=> x.id!==id)); setShowForm(false); setEditing(null); };

  const openDay = (iso:string) => { setDayCursor(iso); setCurrentTab('day'); };

  // Trips library helpers
  const readTrips = () => { try { return JSON.parse(localStorage.getItem(LS_TRIPS)||'[]'); } catch { return []; } };
  const writeTrips = (arr:any[]) => localStorage.setItem(LS_TRIPS, JSON.stringify(arr));
  const openTripId = (id:number) => { const list=readTrips(); const t=list.find((x:any)=> x.id===id); if(!t) return; const {trip, cities:cc, bookings:bb} = t.data||{}; setTripId(id); setTripName(trip?.name||''); setTripStart(trip?.start||''); setTripEnd(trip?.end||''); setTripNotes(trip?.notes||''); setNotesDraft(trip?.notes||''); setClock24(!!trip?.clock24); setCities(cc||[]); setBookings(bb||[]); setDayCursor(trip?.start||''); setCurrentTab('trip'); setShowTrips(false); };
  const duplicateTripId = (id:number) => {
    const list=readTrips();
    const t=list.find((x:any)=> x.id===id);
    if(!t) return;
    const base=(t.name||'Untitled Trip');
    const existingNames=list.map((x:any)=> x.name||'');
    const makeCopyName=(baseName:string)=>{
      const first = `${baseName} (copy)`;
      if(!existingNames.includes(first)) return first;
      let i=2; while(existingNames.includes(`${baseName} (copy${i})`)) i++; return `${baseName} (copy${i})`;
    };
    const newName = makeCopyName(base);
    const newId = Date.now();
    const copy = { id:newId, name:newName, savedAt: Date.now(), data: JSON.parse(JSON.stringify(t.data||{})) };
    list.unshift(copy);
    writeTrips(list);
    const trip=copy.data?.trip||{};
    setTripId(newId);
    setTripName(newName);
    setTripStart(trip.start||'');
    setTripEnd(trip.end||'');
    setTripNotes(trip.notes||'');
    setNotesDraft(trip.notes||'');
    setClock24(!!trip.clock24);
    setCities(copy.data?.cities||[]);
    setBookings(copy.data?.bookings||[]);
    setDayCursor(trip.start||'');
    setCurrentTab('trip');
    setShowTrips(false);
    setTripsTick(t=>t+1);
  };
  const deleteTripId = (id:number) => {
    const list=readTrips().filter((x:any)=> x.id!==id);
    writeTrips(list);
    setTripsTick(t=>t+1);
    if(id===tripId){
      const newId=Date.now();
      setTripId(newId);
      setTripName(''); setTripStart(''); setTripEnd(''); setTripNotes(''); setNotesDraft(''); setCities([]); setBookings([]); setDayCursor(''); setCurrentTab('trip');
    }
  };
  const newTrip = () => { const newId=Date.now(); setTripId(newId); setTripName(''); setTripStart(''); setTripEnd(''); setTripNotes(''); setNotesDraft(''); setCities([]); setBookings([]); setDayCursor(''); setCurrentTab('trip'); setShowTrips(false); };

  return (
    <div className="app-root" style={styles.app}>
      {/* Header */}
      <div style={styles.headerWrap}>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', gap:12 }}>
          <div style={{ flex:1 }}>
            <div style={{ marginBottom:4 }}><div style={styles.h1}>TravelPlan</div></div>
            <div style={{ display:'flex', alignItems:'center', gap:8 }}>
              {!editingName ? (
                <span onClick={()=> setEditingName(true)} style={{ ...styles.h2, cursor:'text', ...(tripName?{}:styles.placeholder) }}>{tripName || 'Trip Name'}</span>
              ) : (
                <input autoFocus value={tripName} onChange={e=> setTripName((e.target as HTMLInputElement).value)} onBlur={()=> setEditingName(false)} style={{ ...styles.h2, border:'none', background:'transparent', outline:'none' }} />
              )}
            </div>
            <div style={{ marginTop:6, display:'flex', alignItems:'baseline', gap:6 }}>
              <span onClick={()=> setOpenPicker('start')} style={{ ...styles.dateDisplay, ...(tripStart?{}:styles.placeholder) }}>{tripStart? new Date(tripStart).toLocaleDateString(undefined,{month:'long',day:'numeric',year:'numeric'}) : 'Start Date'}</span>
              <strong>to</strong>
              <span onClick={()=> setOpenPicker('end')} style={{ ...styles.dateDisplay, ...(tripEnd?{}:styles.placeholder) }}>{tripEnd? new Date(tripEnd).toLocaleDateString(undefined,{month:'long',day:'numeric',year:'numeric'}) : 'End Date'}</span>
            </div>
          </div>
          <div style={{ display:'flex', flexDirection:'column', alignItems:'flex-end', gap:6 }}>
            <div style={{ display:'flex', gap:6 }}>
              <button style={styles.btn} onClick={()=> { setEditing(null); setShowForm(true); }}>Add Booking</button>
              <button style={styles.btnGhost} onClick={()=> setShowCities(true)}>Cities</button>
            </div>
            <div style={{ display:'flex', gap:6 }}>
              <div style={styles.toggle}>
                <button style={{ ...styles.toggleSeg, ...(clock24? {}: styles.toggleActive) }} onClick={()=> setClock24(false)}>12h</button>
                <button style={{ ...styles.toggleSeg, ...(clock24? styles.toggleActive: {}) }} onClick={()=> setClock24(true)}>24h</button>
              </div>
              <button onClick={()=> setConfirmClear(true)} style={styles.smallBtnGhost}>Clear Trip</button>
            </div>
            <div style={{ display:'flex', justifyContent:'flex-end', alignItems:'center' }}>
              <div style={styles.tabBar}>
                <button style={currentTab==='trip'?styles.tabBtnActive:styles.tabBtn} onClick={()=> setCurrentTab('trip')}>Trip</button>
                <button style={currentTab==='list'?styles.tabBtnActive:styles.tabBtn} onClick={()=> setCurrentTab('list')}>List</button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <hr style={styles.hr} />

      {/* Views */}
      {currentTab==='trip' && (<>
        <TripGrid tripStart={tripStart} tripEnd={tripEnd} allDays={allDays} citiesByDate={citiesByDate} bookings={bookings} clock24={clock24} onEdit={openEdit} onOpenDay={openDay} />
        <div style={{ ...styles.grid7, marginTop:8 }}>
          <div style={{ ...styles.dayCell, gridColumn:'1 / -1', minHeight:120 }}>
            <textarea value={notesDraft} onChange={e=> setNotesDraft((e.target as HTMLTextAreaElement).value)} placeholder="" style={{ width:'100%', height:'100%', minHeight:70, resize:'vertical', border:'1px solid #e5e7eb', borderRadius:8, padding:8 }} />
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginTop:8 }}>
              <button style={styles.btn} onClick={()=> setTripNotes(notesDraft)}>Save Note</button>
              <div style={{ display:'flex', gap:6 }}>
                <button style={styles.btn} onClick={()=> setShowTrips(true)}>Manage Trips</button>
                <button style={styles.btnGhost} onClick={exportPDF}>Export PDF</button>
              </div>
            </div>
          </div>
        </div>
      </>)}
      {currentTab==='day' && (<DayView dayCursor={dayCursor||tripStart} setDayCursor={setDayCursor} bookings={bookings} clock24={clock24} onEdit={openEdit} citiesByDate={citiesByDate} />)}
      {currentTab==='list' && (<ListView bookings={bookings} clock24={clock24} onEdit={openEdit} />)}

      {/* Print container */}
      {printing && (
        <div className="print-root">
          <div className="print-section">
            <div style={{ fontWeight:800, fontSize:20 }}>TravelPlan</div>
            <div style={{ fontWeight:800, fontSize:24 }}>{tripName || 'Trip Name'}</div>
            <div style={{ marginBottom:8 }}>
              {(tripStart && tripEnd) ? `${new Date(tripStart+'T00:00').toLocaleDateString(undefined,{month:'long',day:'numeric',year:'numeric'})} to ${new Date(tripEnd+'T00:00').toLocaleDateString(undefined,{month:'long',day:'numeric',year:'numeric'})}` : ''}
            </div>
            <TripGrid tripStart={tripStart} tripEnd={tripEnd} allDays={allDays} citiesByDate={citiesByDate} bookings={bookings} clock24={clock24} onEdit={()=>{}} onOpenDay={()=>{}} />
          </div>
          <div className="print-section">
            <div style={{ fontWeight:800, fontSize:18, marginBottom:6 }}>Day View</div>
            <DayView dayCursor={dayCursor||tripStart} setDayCursor={()=>{}} bookings={bookings} clock24={clock24} onEdit={()=>{}} citiesByDate={citiesByDate} />
          </div>
          <div className="print-section">
            <div style={{ fontWeight:800, fontSize:18, marginBottom:6 }}>List View</div>
            <ListView bookings={bookings} clock24={clock24} onEdit={()=>{}} />
          </div>
        </div>
      )}

      {/* Modals */}
      {openPicker==='start' && (<DatePicker initialISO={tripStart} onSelect={(iso)=> setTripStart(iso)} onClose={()=> setOpenPicker(null)} />)}
      {openPicker==='end' && (<DatePicker initialISO={tripEnd} fallbackMonth={tripStart} onSelect={(iso)=> setTripEnd(iso)} onClose={()=> setOpenPicker(null)} />)}

      <Modal open={confirmClear} onClose={()=> setConfirmClear(false)} title="Clear trip?">
        <div style={{ marginBottom:12 }}>This will remove all trip data and reset to defaults.</div>
        <div style={{ display:'flex', justifyContent:'flex-end', gap:8 }}>
          <button style={styles.btnGhost} onClick={()=> setConfirmClear(false)}>Cancel</button>
          <button style={styles.btn} onClick={()=>{ setConfirmClear(false); setTripName(''); setTripStart(''); setTripEnd(''); setTripNotes(''); setNotesDraft(''); setCities([]); setBookings([]); localStorage.removeItem(LS_TRIP); localStorage.removeItem(LS_CITIES); localStorage.removeItem(LS_BOOKINGS); }}>Confirm</button>
        </div>
      </Modal>

      <Modal open={showForm} onClose={()=> { setShowForm(false); setEditing(null); }} title={editing? 'Booking Detail':'Add booking'}>
        <BookingForm tripStart={tripStart} tripEnd={tripEnd} initial={editing||undefined} clock24={clock24} onSave={saveBooking} onClose={()=> { setShowForm(false); setEditing(null); }} onDelete={(id)=> deleteBooking(id)} />
      </Modal>

      <Modal open={showCities} onClose={()=> setShowCities(false)} title="Cities">
        <CitiesEditor initialCities={cities} tripStart={tripStart} tripEnd={tripEnd} onSave={(list)=>{ setCities(list); setShowCities(false); }} onClose={()=> setShowCities(false)} />
      </Modal>

      {/* Trips Modal */}
      <Modal open={showTrips} onClose={()=> setShowTrips(false)} title="Manage Trips">
        {(() => {
          let list:any[] = [];
          try {
            const raw = localStorage.getItem(LS_TRIPS);
            list = raw ? JSON.parse(raw) : [];
            if(!Array.isArray(list)) list = [];
          } catch { list = []; }
          return (
            <div>
              {/* tick to force re-render on library mutations */}
              <div style={{display:'none'}}>{tripsTick}</div>
              <div style={{ display:'flex', justifyContent:'flex-end', marginBottom:8 }}>
                <button style={styles.btnGhost} onClick={newTrip}>New Trip</button>
              </div>
              {list.length===0 ? (
                <div style={{ color:'#6b7280' }}>No saved trips yet.</div>
              ) : (
                <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(220px,1fr))', gap:8 }}>
                  {list.map((t:any)=>(
                    <div key={t.id} style={{ border:'1px solid #e5e7eb', borderRadius:10, padding:10, background:'#fff' }}>
                      <div style={{ fontWeight:700, marginBottom:4 }}>{t.name||'Untitled Trip'}</div>
                      <div style={{ fontSize:12, color:'#6b7280', marginBottom:8 }}>
                        {t.data?.trip?.start && t.data?.trip?.end ? `${new Date(t.data.trip.start+'T00:00').toLocaleDateString()} – ${new Date(t.data.trip.end+'T00:00').toLocaleDateString()}` : 'No dates'}
                      </div>
                      <div style={{ display:'flex', gap:6 }}>
                        {confirmTripDelId!==t.id && (<button style={styles.smallBtnGhost} onClick={()=> openTripId(t.id)}>Open</button>)}
                        {confirmTripDelId!==t.id && (<button style={styles.smallBtnGhost} onClick={()=> duplicateTripId(t.id)}>Duplicate</button>)}
                        {confirmTripDelId===t.id ? (
                          <>
                            <button style={styles.smallBtnGhost} onClick={()=> setConfirmTripDelId(null)}>Cancel</button>
                            <button style={{...styles.smallBtnGhost, color:'#b91c1c', borderColor:'#b91c1c'}} onClick={()=>{ deleteTripId(t.id); setConfirmTripDelId(null); }}>Confirm Delete</button>
                          </>
                        ) : (
                          <button style={styles.smallBtnGhost} onClick={()=> setConfirmTripDelId(t.id)}>Delete</button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })()}
      </Modal>
    </div>
  );
}
