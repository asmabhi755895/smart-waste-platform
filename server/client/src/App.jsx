import { useEffect, useState, createContext, useContext } from "react";
import { Routes, Route, Link, NavLink, useNavigate, useParams, useLocation, Navigate } from "react-router-dom";
import { io } from "socket.io-client";
import { api, getUser, setSession, clearSession, getToken, imageUrl, SOCKET_URL } from "./api";

const AuthContext = createContext(null);
const useAuth = () => useContext(AuthContext);
const money = n => `₹${Number(n || 0).toLocaleString("en-IN")}`;
const categories = ["Plastic","Paper","Metal","Glass","Electronic Waste","Furniture","Organic","Other"];

function App(){
  const [user,setUser] = useState(getUser());
  const login = (token,u)=>{setSession(token,u);setUser(u);};
  const logout = ()=>{clearSession();setUser(null);};
  return <AuthContext.Provider value={{user,login,logout}}>
    <header className="topbar"><Link className="brand" to="/">♻ EcoWaste</Link><nav>
      <NavLink to="/disposal">Disposal Guide</NavLink><NavLink to="/sell-waste">Sell Waste</NavLink><NavLink to="/marketplace">Marketplace</NavLink>
      {user && <NavLink to="/my-listings">My Listings</NavLink>}
      {user && <NavLink to="/messages">Messages</NavLink>}
    </nav><div className="account">{user ? <><span>{user.name}</span><button className="small ghost" onClick={logout}>Logout</button></> : <><Link to="/login">Login</Link><Link className="button small" to="/register">Register</Link></>}</div></header>
    <main><Routes>
      <Route path="/" element={<Home/>}/>
      <Route path="/disposal" element={<ProtectedRoute><Disposal/></ProtectedRoute>}/>
      <Route path="/sell-waste" element={<ProtectedRoute><SellWaste/></ProtectedRoute>}/>
      <Route path="/marketplace" element={<ProtectedRoute><Marketplace/></ProtectedRoute>}/>
      <Route path="/listing/:id" element={<ProtectedRoute><ListingDetail/></ProtectedRoute>}/>
      <Route path="/my-listings" element={<ProtectedRoute><MyListings/></ProtectedRoute>}/>
      <Route path="/messages" element={<ProtectedRoute><Messages/></ProtectedRoute>}/>
      <Route path="/messages/:id" element={<ProtectedRoute><Chat/></ProtectedRoute>}/>
      <Route path="/login" element={<AuthPage mode="login"/>}/><Route path="/register" element={<AuthPage mode="register"/>}/>
      <Route path="*" element={<section className="panel"><h2>Page not found</h2><Link to="/">Go home</Link></section>}/>
    </Routes></main>
    <footer>Smart Waste Management & Recycling Platform · Academic project</footer>
  </AuthContext.Provider>;
}

function Home(){const {user}=useAuth();return <><section className="hero"><span className="eyebrow">SMART WASTE MANAGEMENT</span><h1>Give unwanted things<br/>a better destination.</h1><p>Learn how to dispose of waste, find recycling services and connect with buyers through bidding.</p>{user?<Link className="button" to="/disposal">Explore the platform</Link>:<div className="hero-actions"><Link className="button" to="/login">Login to get started</Link><Link className="button secondary" to="/register">Create an account</Link></div>}</section><section className="feature-grid">
  <Feature icon="📘" title="Disposal Guide" text="Search waste items and learn safe disposal, preparation and reuse options." to="/disposal"/>
  <Feature icon="📍" title="Sell Waste" text="Find nearby scrap dealers and recycling centres that may accept your material." to="/sell-waste"/>
  <Feature icon="🔨" title="Scrap & Waste Bidding" text="List one item or a group of items and receive competing offers from buyers." to="/marketplace"/>
</section><section className="notice"><b>Project note:</b> Agency details and prices may need confirmation. Do not treat an unverified discovery result as a confirmed buyer.</section></>}
function Feature({icon,title,text,to}){return <Link className="feature card" to={to}><span className="feature-icon">{icon}</span><h2>{title}</h2><p>{text}</p><b>Open feature →</b></Link>}

function Disposal(){
  const guideCategories = [
    { name: "All", icon: "✦" },
    { name: "Plastic", icon: "♻" },
    { name: "Paper", icon: "📄" },
    { name: "Metal", icon: "🥫" },
    { name: "Glass", icon: "🍾" },
    { name: "Electronic Waste", icon: "🔌" },
    { name: "Furniture", icon: "🪑" },
    { name: "Organic", icon: "🌱" },
    { name: "Other", icon: "📦" }
  ];
  const [q,setQ]=useState("");
  const [category,setCategory]=useState("All");
  const [items,setItems]=useState([]);
  const [selected,setSelected]=useState(null);
  const [error,setError]=useState("");
  const [loading,setLoading]=useState(true);

  async function loadItems(search=q, selectedCategory=category){
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("q", search.trim());
      if (selectedCategory !== "All") params.set("category", selectedCategory);
      const d=await api(`/waste?${params.toString()}`);
      setItems(d.items || []);
      setSelected(current => current && (d.items || []).some(item => item._id === current._id) ? current : null);
      setError("");
    } catch(err) {
      setError(err.message || "Could not load the disposal guides.");
      setItems([]);
    } finally { setLoading(false); }
  }
  useEffect(()=>{loadItems("", "All");},[]);

  function chooseCategory(name){setCategory(name);setSelected(null);loadItems(q,name);}
  function submitSearch(e){e.preventDefault();loadItems(q,category);}
  function clearSearch(){setQ("");loadItems("",category);}
  const categoryIcon = guideCategories.find(c=>c.name===selected?.category)?.icon || "♻";

  return <section className="disposal-page">
    <div className="disposal-hero">
      <div className="disposal-hero-copy">
        <span className="eyebrow">A SMALL CHANGE MAKES A BIG DIFFERENCE</span>
        <h1>Not sure where it goes?<br/><em>Find the right way.</em></h1>
        <p>Search everyday items to learn how to prepare, reuse and dispose of them responsibly.</p>
        <form className="guide-search" onSubmit={submitSearch}>
          <span aria-hidden="true">⌕</span>
          <input value={q} onChange={e=>setQ(e.target.value)} placeholder="Try ‘plastic bottle’ or ‘old newspaper’" aria-label="Search waste items"/>
          {q && <button type="button" className="search-clear" onClick={clearSearch}>Clear</button>}
          <button type="submit">Find guide</button>
        </form>
      </div>
      <div className="disposal-hero-art" aria-hidden="true"><div className="orbit orbit-one"></div><div className="orbit orbit-two"></div><div className="hero-leaf">♻</div><span className="floating-item item-bottle">♧</span><span className="floating-item item-paper">▤</span><span className="floating-item item-can">🥫</span></div>
    </div>

    <div className="guide-section-heading"><div><span className="eyebrow">EXPLORE BY MATERIAL</span><h2>What are you throwing away?</h2></div><span className="guide-count">{items.length} {items.length===1?"guide":"guides"} found</span></div>
    <div className="category-chips" aria-label="Filter by waste category">
      {guideCategories.map(c=><button key={c.name} type="button" className={`category-chip ${category===c.name?"selected":""}`} onClick={()=>chooseCategory(c.name)}><span>{c.icon}</span>{c.name}</button>)}
    </div>

    <div className="guide-layout">
      <div className="guide-results">
        <div className="guide-results-heading"><h3>{category==="All"?"Available guides":`${category} guides`}</h3><span>Choose an item to see its guide</span></div>
        {loading ? <div className="guide-state">Loading disposal guides…</div> : error ? <div className="guide-state guide-error">{error}<button className="secondary" onClick={()=>loadItems()}>Try again</button></div> : items.length ? <div className="guide-item-grid">{items.map(item=><button type="button" key={item._id} onClick={()=>setSelected(item)} className={`guide-item ${selected?._id===item._id?"active":""}`}><span className="guide-item-icon">{guideCategories.find(c=>c.name===item.category)?.icon || "♻"}</span><span className="guide-item-copy"><b>{item.itemName}</b><small>{item.material} · {item.category}</small></span><span className="guide-item-arrow">›</span></button>)}</div> : <div className="guide-state"><span className="guide-state-icon">⌕</span><b>No matching guide found</b><p>Try another item name or choose a different material category.</p><button className="secondary" onClick={()=>{setQ("");setCategory("All");loadItems("","All");}}>Show all guides</button></div>}
      </div>

      <aside className="guide-detail-wrap">
        {selected ? <article className="guide-detail">
          <div className="guide-detail-top"><span className="guide-detail-icon">{categoryIcon}</span><span className="tag">{selected.category}</span></div>
          <h2>{selected.itemName}</h2>
          <p className="guide-material">Material: <b>{selected.material}</b></p>
          <div className={`recycle-status ${selected.recyclable?"is-recyclable":"check-local"}`}><span>{selected.recyclable?"✓":"i"}</span><div><b>{selected.recyclable?"Generally recyclable":"Check local disposal options"}</b><small>{selected.recyclable?"Keep it clean and follow your local collection rules.":"Available facilities and accepted materials vary by location."}</small></div></div>
          <InfoList title="How to dispose" items={selected.disposalSteps}/>
          <InfoList title="Safety precautions" items={selected.precautions}/>
          <InfoList title="Ideas to reuse" items={selected.reuseIdeas}/>
          {selected.sellable && <div className="guide-sell-note"><b>This item may have resale value.</b><p>{selected.buyerType || "Check with a local scrap dealer or recycling centre."}</p><Link to="/sell-waste">Explore selling options →</Link></div>}
          <p className="guide-disclaimer">Guidance is general. Follow local waste collection rules and contact your municipality for special disposal requirements.</p>
        </article> : <div className="guide-detail-placeholder"><div className="placeholder-symbol">♻</div><h3>Your disposal guide</h3><p>Select an item from the list to see step-by-step disposal instructions, precautions and reuse ideas.</p><div className="placeholder-tip"><b>Quick tip</b><span>When possible, keep recyclable materials clean, dry and separated.</span></div></div>}
      </aside>
    </div>
  </section>;
}
function InfoList({title,items=[]}){return <div><h3>{title}</h3>{items.length?<ul>{items.map((x,i)=><li key={i}>{x}</li>)}</ul>:<p className="muted">No information added yet.</p>}</div>}

function SellWaste(){
  const [items,setItems]=useState([]),[chosen,setChosen]=useState(""),[lat,setLat]=useState(""),[lng,setLng]=useState(""),[radius,setRadius]=useState("10"),[results,setResults]=useState([]),[message,setMessage]=useState("");
  useEffect(()=>{api("/waste").then(d=>setItems(d.items)).catch(e=>setMessage(e.message));},[]);
  function locate(){if(!navigator.geolocation){setMessage("Geolocation is unavailable. Enter coordinates manually.");return;}navigator.geolocation.getCurrentPosition(pos=>{setLat(String(pos.coords.latitude));setLng(String(pos.coords.longitude));setMessage("Location captured.");},()=>setMessage("Location permission denied. Enter coordinates manually."));}
  async function search(e){e.preventDefault();try{const d=await api(`/agencies/nearby?lat=${lat}&lng=${lng}&material=${encodeURIComponent(chosen)}&radiusKm=${radius}`);setResults(d.agencies);setMessage(d.agencies.length?"Results found. Confirm material acceptance with each agency.":"No matching agencies found in this radius.");}catch(err){setMessage(err.message);}}
  const item=items.find(x=>x._id===chosen);
  return <section><PageTitle title="Sell Waste" subtitle="Find possible scrap buyers and recycling centres near your location."/>
    <div className="card form-card"><label>Choose material or item<select value={chosen} onChange={e=>setChosen(e.target.value)}><option value="">Select waste item</option>{items.map(i=><option key={i._id} value={i._id}>{i.itemName} — {i.material}</option>)}</select></label>
      {item&&<div className="subcard"><b>{item.itemName}</b><p>{item.buyerType||"Potential scrap or recycling buyer"}</p><InfoList title="Preparation" items={item.sellingPreparation}/><p>{item.priceNote}</p></div>}
      <button type="button" className="secondary" onClick={locate}>Use my current location</button>
      <form onSubmit={search} className="form-grid"><label>Latitude<input required value={lat} onChange={e=>setLat(e.target.value)} placeholder="e.g. 10.7867"/></label><label>Longitude<input required value={lng} onChange={e=>setLng(e.target.value)} placeholder="e.g. 76.6548"/></label><label>Radius (km)<input type="number" min="1" max="100" value={radius} onChange={e=>setRadius(e.target.value)}/></label><button disabled={!chosen}>Find agencies</button></form><p className="muted">{message}</p>
    </div>
    <div className="agency-grid">{results.map(a=><article className="card" key={a._id}><div className="row-between"><h3>{a.name}</h3><span className={a.verified?"tag":"tag warning"}>{a.verified?"Verified":"Unverified"}</span></div><p>{a.address}</p><p><b>Distance:</b> {a.distanceKm} km</p><p><b>Materials:</b> {a.acceptedMaterials.join(", ")}</p><p>{a.phone||"Phone not available"}</p><p className="muted">{a.buyingPriceNote}</p></article>)}</div>
  </section>;
}

function Marketplace(){
  const [listings,setListings]=useState([]),[q,setQ]=useState(""),[error,setError]=useState("");
  async function load(){try{const d=await api(`/listings?q=${encodeURIComponent(q)}`);setListings(d.listings);setError("");}catch(e){setError(e.message);}}
  useEffect(()=>{load();},[]);
  return <section><PageTitle title="Scrap & Waste Marketplace" subtitle="Browse unwanted materials offered by people and agencies."/><form className="searchbar" onSubmit={e=>{e.preventDefault();load();}}><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search listings"/><button>Search</button></form>
    {error&&<p className="error">{error}</p>}<div className="listing-grid">{listings.map(l=><ListingCard key={l._id} listing={l}/>)}</div>{!listings.length&&!error&&<div className="empty">No open listings yet. Sign in to create the first listing.</div>}
  </section>;
}
function ListingCard({listing:l}){return <Link to={`/listing/${l._id}`} className="card listing-card">{l.photos?.[0]&&<img src={imageUrl(l.photos[0])} alt={l.title}/>}<span className="tag">{l.category}</span><h3>{l.title}</h3><p>{l.description.slice(0,120)}</p><div className="row-between"><span>Starting {money(l.startingBid)}</span><b>Highest {money(l.highestBid||l.startingBid)}</b></div><small>{l.bidCount} bids · by {l.seller?.name||"Seller"}</small></Link>}

function ListingDetail(){
  const {id}=useParams();const {user}=useAuth();const [data,setData]=useState(null),[amount,setAmount]=useState(""),[msg,setMsg]=useState("");
  async function load(){try{setData(await api(`/listings/${id}`));}catch(e){setMsg(e.message);}}
  useEffect(()=>{load();},[id]);
  async function bid(e){e.preventDefault();try{await api(`/listings/${id}/bids`,{method:"POST",body:JSON.stringify({amount:Number(amount)})});setMsg("Bid placed successfully.");setAmount("");load();}catch(e){setMsg(e.message);}}
  if(!data)return <section className="panel">{msg||"Loading listing..."}</section>;
  const l=data.listing,own=user&&String(user.id)===String(l.seller?._id||l.seller);
  return <section><Link to="/marketplace">← Marketplace</Link><div className="card detail"><span className="tag">{l.status}</span><h1>{l.title}</h1>{l.photos?.length>0&&<div className="photo-grid">{l.photos.map(x=><img key={x} src={imageUrl(x)} alt={l.title}/>)}</div>}<p>{l.description}</p><p><b>Category:</b> {l.category} · <b>Condition:</b> {l.condition}</p><p><b>Items:</b> {l.items?.join(", ")||"Not separately listed"}</p><p><b>Location:</b> {l.locationText||"Not provided"}</p><h2>Starting bid: {money(l.startingBid)}</h2><h2>Current highest: {money(l.highestBid||l.startingBid)}</h2><p>{l.bidCount} bids</p>
    {l.status==="open"&&!own&&user&&<form className="inline-form" onSubmit={bid}><input type="number" min={Math.max(l.startingBid,l.highestBid+1)} value={amount} onChange={e=>setAmount(e.target.value)} placeholder={`Minimum ${Math.max(l.startingBid,l.highestBid+1)}`} required/><button>Place bid</button></form>}
    {l.status==="open"&&!user&&<p><Link to="/login">Sign in</Link> to place a bid.</p>}
    {own&&<p>You own this listing. View bids under My Listings.</p>}
    {msg&&<p className="notice">{msg}</p>}
  </div></section>;
}

function MyListings(){
  const {user}=useAuth();const [items,setItems]=useState([]),[selected,setSelected]=useState(null),[bids,setBids]=useState([]),[msg,setMsg]=useState("");
  async function load(){try{const d=await api("/listings/mine");setItems(d.listings);}catch(e){setMsg(e.message);}}
  useEffect(()=>{load();},[]);
  async function showBids(l){setSelected(l);try{const d=await api(`/listings/${l._id}/bids`);setBids(d.bids);}catch(e){setMsg(e.message);}}
  async function accept(id){try{const d=await api(`/bids/${id}/accept`,{method:"POST"});setMsg("Bid accepted. Private chat is now available.");load();showBids(selected);}catch(e){setMsg(e.message);}}
  async function create(e){e.preventDefault();const form=e.currentTarget;const f=new FormData(form);const rawItems=String(f.get("items")||"");f.set("items",JSON.stringify(rawItems.split(",").map(x=>x.trim()).filter(Boolean)));try{await api("/listings",{method:"POST",body:f});form.reset();setMsg("Listing created.");load();}catch(err){setMsg(err.message);}}
  if(!user)return <AuthRequired/>;
  return <section><PageTitle title="My Listings" subtitle="Create listings and review bids from buyers."/>
    <div className="card form-card"><h2>Create a waste/scrap listing</h2><form onSubmit={create} className="stack"><label>Title<input name="title" required placeholder="e.g. Mixed plastic bottles and metal scrap"/></label><label>Description<textarea name="description" required rows="3"/></label><div className="form-grid"><label>Category<select name="category">{categories.map(c=><option key={c}>{c}</option>)}</select></label><label>Condition<select name="condition"><option>Mixed</option><option>Reusable</option><option>Damaged</option><option>Scrap</option><option>Other</option></select></label><label>Starting bid (₹)<input name="startingBid" type="number" min="1" required/></label><label>Location<input name="locationText" placeholder="Town / area"/></label></div><label>Items in this group (comma separated)<input name="items" placeholder="Plastic bottles, broken chair, metal pieces" onChange={e=>{}}/></label><label>Photos (up to 5)<input name="photos" type="file" accept="image/jpeg,image/png,image/webp" multiple/></label><button>Create listing</button></form></div>
    {msg&&<p className="notice">{msg}</p>}<div className="two-col"><div className="list">{items.map(l=><button className="list-item" key={l._id} onClick={()=>showBids(l)}><b>{l.title}</b><small>{l.status} · {l.bidCount} bids</small></button>)}</div><div className="card detail"><h2>{selected?.title||"Select a listing"}</h2>{selected&&<><p>Starting {money(selected.startingBid)} · Highest {money(selected.highestBid)}</p>{bids.map(b=><div className="bid-row" key={b._id}><div><b>{b.buyer?.name}</b><small>{b.status}</small></div><strong>{money(b.amount)}</strong>{selected.status==="open"&&b.status==="pending"&&<button className="small" onClick={()=>accept(b._id)}>Accept bid</button>}</div>)}</>}</div></div>
  </section>;
}

function Messages(){
  const {user}=useAuth();const [convs,setConvs]=useState([]);
  useEffect(()=>{if(user)api("/conversations").then(d=>setConvs(d.conversations)).catch(()=>{});},[user]);
  if(!user)return <AuthRequired/>;
  return <section><PageTitle title="Messages" subtitle="Private chats are available after a seller accepts a bid."/><div className="list">{convs.map(c=><Link className="list-item" to={`/messages/${c._id}`} key={c._id}><b>{c.listing?.title}</b><small>With {String(user.id)===String(c.seller?._id)?c.buyer?.name:c.seller?.name}</small></Link>)}</div>{!convs.length&&<div className="empty">No accepted bids or conversations yet.</div>}</section>;
}

function Chat(){
  const {id}=useParams();const {user}=useAuth();const [data,setData]=useState(null),[body,setBody]=useState(""),[error,setError]=useState("");
  useEffect(()=>{
    if(!user)return;
    let socket;
    api(`/conversations/${id}/messages`).then(d=>{setData(d);socket=io(SOCKET_URL,{auth:{token:getToken()}});socket.emit("join-conversation",id);socket.on("new-message",m=>setData(old=>old?{...old,messages:[...old.messages,m]}:old));}).catch(e=>setError(e.message));
    return ()=>socket?.disconnect();
  },[id,user]);
  async function send(e){e.preventDefault();try{const d=await api(`/conversations/${id}/messages`,{method:"POST",body:JSON.stringify({body})});setData(old=>({...old,messages:[...old.messages.filter(m=>m._id!==d.message._id),d.message]}));setBody("");}catch(e){setError(e.message);}}
  if(!user)return <AuthRequired/>;
  return <section><PageTitle title="Private Chat" subtitle={data?.conversation?.listing?.title||"Conversation"}/><div className="chatbox">{data?.messages.map(m=><div className={`bubble ${String(m.sender?._id)===String(user.id)?"mine":""}`} key={m._id}><b>{m.sender?.name}</b><p>{m.body}</p><small>{new Date(m.createdAt).toLocaleString()}</small></div>)}</div>{error&&<p className="error">{error}</p>}<form className="inline-form" onSubmit={send}><input value={body} onChange={e=>setBody(e.target.value)} maxLength="3000" placeholder="Write a message..." required/><button>Send</button></form></section>;
}

function AuthPage({mode}){
  const {login,user}=useAuth();const nav=useNavigate();const location=useLocation();const destination=location.state?.from?.pathname||"/";const [form,setForm]=useState({name:"",email:"",password:""});const [error,setError]=useState("");
  useEffect(()=>{if(user)nav(destination,{replace:true});},[user,destination,nav]);
  async function submit(e){e.preventDefault();try{const d=await api(`/auth/${mode}`,{method:"POST",body:JSON.stringify(form)});login(d.token,d.user);nav(destination,{replace:true});}catch(e){setError(e.message);}}
  return <section className="auth-wrap"><form className="card form-card stack" onSubmit={submit}><h1>{mode==="login"?"Sign in":"Create account"}</h1>{mode==="register"&&<label>Name<input required value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label>}<label>Email<input type="email" required value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/></label><label>Password<input type="password" minLength="8" required value={form.password} onChange={e=>setForm({...form,password:e.target.value})}/></label>{error&&<p className="error">{error}</p>}<button>{mode==="login"?"Login":"Register"}</button><p>{mode==="login"?"New here? ":"Already registered? "}<Link to={mode==="login"?"/register":"/login"}>{mode==="login"?"Create an account":"Sign in"}</Link></p></form></section>;
}
function ProtectedRoute({children}){
  const {user}=useAuth();
  const location=useLocation();
  if(!user)return <Navigate to="/login" replace state={{from:location}}/>;
  return children;
}
function AuthRequired(){return <div className="empty">Please <Link to="/login">sign in</Link> to use this feature.</div>}
function PageTitle({title,subtitle}){return <div className="page-title"><span className="eyebrow">ECOWASTE PLATFORM</span><h1>{title}</h1><p>{subtitle}</p></div>}
export default App;
