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
  const [mobileMenuOpen,setMobileMenuOpen] = useState(false);
  const location = useLocation();

  // Always close the mobile navigation after a route change, including
  // browser back/forward navigation on mobile devices.
  useEffect(()=>{
    setMobileMenuOpen(false);
  },[location.pathname]);
  const login = (token,u)=>{setSession(token,u);setUser(u);};
  const logout = ()=>{clearSession();setUser(null);setMobileMenuOpen(false);};
  const updateUser = (updatedUser)=>{setSession(getToken(),updatedUser);setUser(updatedUser);};
  const closeMobileMenu = ()=>setMobileMenuOpen(false);
  return <AuthContext.Provider value={{user,login,logout,updateUser}}>
    <header className="topbar">
      <Link className="brand" to="/" onClick={closeMobileMenu}><span className="brand-mark">♻</span><span>Eco<span>Loop</span><small>SMART WASTE PLATFORM</small></span></Link>
      <button className="mobile-menu-toggle" type="button" aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"} aria-expanded={mobileMenuOpen} onClick={()=>setMobileMenuOpen(v=>!v)}>{mobileMenuOpen ? "✕" : "☰"}</button>
      <nav className={mobileMenuOpen ? "site-nav open" : "site-nav"}>
        <NavLink to="/disposal" onClick={closeMobileMenu}>Disposal Guide</NavLink>
        <NavLink to="/sell-waste" onClick={closeMobileMenu}>Sell Waste</NavLink>
        <NavLink to="/marketplace" onClick={closeMobileMenu}>Marketplace</NavLink>
        {user && <NavLink to="/my-listings" onClick={closeMobileMenu}>My Listings</NavLink>}
        {user && <NavLink to="/messages" onClick={closeMobileMenu}>Messages</NavLink>}
        {user && <NavLink to="/profile" onClick={closeMobileMenu}>Profile</NavLink>}
        <div className="mobile-account-links">{user ? <><span>{user.name}</span><button className="small ghost" onClick={logout}>Logout</button></> : <><Link to="/login" onClick={closeMobileMenu}>Login</Link><Link className="button small" to="/register" onClick={closeMobileMenu}>Register</Link></>}</div>
      </nav>
      <div className="account desktop-account">{user ? <><Link to="/profile">{user.name}</Link><button className="small ghost" onClick={logout}>Logout</button></> : <><Link to="/login">Login</Link><Link className="button small" to="/register">Register</Link></>}</div>
    </header>
    <main><Routes>
      <Route path="/" element={<Home/>}/>
      <Route path="/disposal" element={<ProtectedRoute><Disposal/></ProtectedRoute>}/>
      <Route path="/sell-waste" element={<ProtectedRoute><SellWaste/></ProtectedRoute>}/>
      <Route path="/marketplace" element={<ProtectedRoute><Marketplace/></ProtectedRoute>}/>
      <Route path="/listing/:id" element={<ProtectedRoute><ListingDetail/></ProtectedRoute>}/>
      <Route path="/my-listings" element={<ProtectedRoute><MyListings/></ProtectedRoute>}/>
      <Route path="/messages" element={<ProtectedRoute><Messages/></ProtectedRoute>}/>
      <Route path="/profile" element={<ProtectedRoute><Profile/></ProtectedRoute>}/>
      <Route path="/messages/:id" element={<ProtectedRoute><Chat/></ProtectedRoute>}/>
      <Route path="/login" element={<AuthPage mode="login"/>}/><Route path="/register" element={<AuthPage mode="register"/>}/><Route path="/forgot-password" element={<ForgotPassword/>}/>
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
  const [q,setQ]=useState("");
  const [items,setItems]=useState([]);
  const [selected,setSelected]=useState(null);
  const [error,setError]=useState("");
  const [loading,setLoading]=useState(false);
  const [activeCategory,setActiveCategory]=useState("All");

  async function search(e){
    e?.preventDefault();
    setLoading(true);
    setError("");
    try{
      const d=await api(`/waste?q=${encodeURIComponent(q.trim())}`);
      const nextItems=Array.isArray(d.items)?d.items:[];
      setItems(nextItems);
      setSelected(null);
      setActiveCategory("All");
    }catch(err){
      setError(err.message||"Unable to load disposal guide items.");
    }finally{
      setLoading(false);
    }
  }
  useEffect(()=>{search();},[]);

  const categoryNames=["All",...new Set(items.map(i=>i.category).filter(Boolean))];
  const visibleItems=activeCategory==="All"?items:items.filter(i=>i.category===activeCategory);
  const categoryIcon=(category="")=>({Plastic:"♻️",Paper:"📄",Metal:"🔩",Glass:"🫙","Electronic Waste":"🔌",Furniture:"🪑",Organic:"🍃",Other:"📦"}[category]||"♻️");

  return <section className="disposal-page">
    <div className="disposal-hero">
      <div className="disposal-hero-copy">
        <span className="disposal-kicker">WASTE SMARTER · LIVE GREENER</span>
        <h1>Give every item<br/><span>a better next life.</span></h1>
        <p>Find clear guidance on recycling, safe disposal and reuse. Search for an item to get started.</p>
        <div className="disposal-hero-points"><span>✓ Simple instructions</span><span>✓ Safer disposal</span><span>✓ Reuse ideas</span></div>
      </div>
      <div className="disposal-hero-art" aria-hidden="true"><span className="disposal-art-orbit orbit-one"/><span className="disposal-art-orbit orbit-two"/><span className="disposal-art-leaf">♻</span><span className="disposal-art-caption">SMALL ACTIONS<br/>MAKE A BIG CHANGE</span></div>
    </div>

    <div className="disposal-search-panel">
      <div className="disposal-section-heading"><div><span className="disposal-kicker">EXPLORE THE GUIDE</span><h2>What would you like to dispose of?</h2></div><span className="disposal-count">{items.length} {items.length===1?"item":"items"} available</span></div>
      <form className="disposal-search" onSubmit={search}>
        <span className="disposal-search-icon" aria-hidden="true">⌕</span>
        <input value={q} onChange={e=>setQ(e.target.value)} aria-label="Search waste items" placeholder="Try plastic bottle, newspaper, battery…"/>
        {q&&<button type="button" className="disposal-clear" onClick={()=>setQ("")} aria-label="Clear search">×</button>}
        <button type="submit" disabled={loading}>{loading?"Searching…":"Search guide"}</button>
      </form>
      {error&&<p className="error" role="alert">{error}</p>}
      <div className="disposal-category-row" aria-label="Filter by waste category">
        {categoryNames.map(category=><button type="button" key={category} className={`disposal-category-chip ${activeCategory===category?"active":""}`} onClick={()=>setActiveCategory(category)}>{category!=="All"&&<span>{categoryIcon(category)}</span>}{category}</button>)}
      </div>
    </div>

    <div className="disposal-results-heading"><div><span className="disposal-kicker">BROWSE MATERIALS</span><h2>{activeCategory==="All"?"Disposal library":activeCategory+" guide"}</h2></div><span className="disposal-result-count">{visibleItems.length} results</span></div>
    {loading?<div className="disposal-empty"><span className="disposal-empty-icon">↻</span><h3>Loading disposal guide…</h3><p>Getting the latest waste items and recommendations.</p></div>:visibleItems.length?<div className="disposal-content-grid">
      <div className="disposal-item-grid">
        {visibleItems.map(i=><button type="button" className={`disposal-item-card ${selected?._id===i._id?"selected":""}`} key={i._id} onClick={()=>setSelected(i)} aria-pressed={selected?._id===i._id}>
          <span className="disposal-item-icon">{categoryIcon(i.category)}</span>
          <span className="disposal-item-copy"><b>{i.itemName}</b><small>{i.category} · {i.material}</small></span>
          <span className="disposal-item-arrow" aria-hidden="true">›</span>
        </button>)}
      </div>
      <aside className="disposal-detail-panel" aria-live="polite">
        {selected?<>
          <div className="disposal-detail-top"><span className="disposal-item-icon large">{categoryIcon(selected.category)}</span><span className="tag">{selected.category}</span></div>
          <h2>{selected.itemName}</h2>
          <p className="disposal-material-line">Material: <b>{selected.material}</b></p>
          <div className={`disposal-recycle-status ${selected.recyclable?"is-recyclable":""}`}><span>{selected.recyclable?"♻":"ⓘ"}</span><div><b>{selected.recyclable?"Usually recyclable":"Check local disposal options"}</b><small>{selected.recyclable?"Acceptance depends on local collection rules.":"Some facilities may accept this item. Check before disposal."}</small></div></div>
          <div className="disposal-detail-sections"><InfoList title="Disposal steps" items={selected.disposalSteps}/><InfoList title="Safety precautions" items={selected.precautions}/><InfoList title="Reuse ideas" items={selected.reuseIdeas}/></div>
        </>:<div className="disposal-detail-placeholder"><span>☝</span><h3>Select an item</h3><p>Choose a waste item from the list to see its disposal steps, safety precautions and reuse ideas.</p></div>}
      </aside>
    </div>:<div className="disposal-empty"><span className="disposal-empty-icon">⌕</span><h3>No matching items found</h3><p>Try another search term or choose a different category.</p><button type="button" className="secondary" onClick={()=>{setQ("");setActiveCategory("All");search();}}>Show all items</button></div>}
  </section>;
}
function InfoList({title,items=[]}){return <div><h3>{title}</h3>{items.length?<ul>{items.map((x,i)=><li key={i}>{x}</li>)}</ul>:<p className="muted">No information added yet.</p>}</div>}


function SellWaste() {
  const [items, setItems] = useState([]);
  const [chosen, setChosen] = useState("");
  const [lat, setLat] = useState("");
  const [lng, setLng] = useState("");
  const [radius, setRadius] = useState("10");
  const [results, setResults] = useState([]);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api("/waste")
      .then(d => setItems(d.items || []))
      .catch(e => setMessage(e.message));
  }, []);

  const item = items.find(x => x._id === chosen);

  function locate() {
    if (!navigator.geolocation) {
      setMessage("Your browser does not support location detection.");
      return;
    }

    setLoading(true);
    setMessage("Detecting your location...");

    navigator.geolocation.getCurrentPosition(
      pos => {
        setLat(String(pos.coords.latitude));
        setLng(String(pos.coords.longitude));
        setMessage("Location captured. Select Find Nearby Shops.");
        setLoading(false);
      },
      error => {
        setLoading(false);
        setMessage(
          error.code === 1
            ? "Location permission denied. Allow location access or enter coordinates manually."
            : "Unable to detect location. Try again or enter coordinates manually."
        );
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }
    );
  }

  async function search(e) {
    e.preventDefault();

    if (!item) {
      setMessage("Please select a waste item.");
      return;
    }

    if (!lat || !lng) {
      setMessage("Please detect or enter your location first.");
      return;
    }

    setLoading(true);
    setResults([]);
    setMessage("Searching nearby scrap shops and recycling centres...");

    try {
      const material = item.material || item.category || item.itemName;

      const d = await api(
        `/agencies/discover?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}&material=${encodeURIComponent(material)}&radiusKm=${radius}`
      );

      setResults(d.agencies || []);

      setMessage(
        d.count
          ? `${d.count} possible facilities found within ${radius} km. Confirm material acceptance directly with each shop.`
          : `No mapped facilities found within ${radius} km. Try increasing the search radius.`
      );
    } catch (err) {
      setMessage(err.message || "Unable to search nearby shops. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section>
      <PageTitle
        title="Sell Waste"
        subtitle="Discover nearby scrap dealers and recycling centres without manually searching for them."
      />

      <div className="card form-card">
        <label>
          Choose waste material 
          <select
            value={chosen}
            onChange={e => {
              setChosen(e.target.value);
              setResults([]);
              setMessage("");
            }}
          >
            <option value="">Select waste item</option>
            {items.map(i => (
              <option key={i._id} value={i._id}>
                {i.itemName} — {i.material}
              </option>
            ))}
          </select>
        </label>

        {item && (
          <div className="subcard">
            <b>{item.itemName}</b>
            <p>{item.buyerType || "Potential scrap or recycling buyer"}</p>
            <InfoList
              title="Preparation"
              items={item.sellingPreparation}
            />
            <p>{item.priceNote}</p>
          </div>
        )}

        <button
          type="button"
          className="secondary"
          onClick={locate}
          disabled={loading}
        >
          {loading ? "Please wait..." : "Use my current location"}
        </button>

        <form onSubmit={search} className="form-grid">
          <label>
            Latitude
            <input
              required
              type="number"
              step="any"
              value={lat}
              onChange={e => setLat(e.target.value)}
              placeholder="Enter latitude"
            />
          </label>

          <label>
            Longitude
            <input
              required
              type="number"
              step="any"
              value={lng}
              onChange={e => setLng(e.target.value)}
              placeholder="Enter longitude"
            />
          </label>

          <label>
            Search radius
            <select
              value={radius}
              onChange={e => setRadius(e.target.value)}
            >
              <option value="5">5 km</option>
              <option value="10">10 km</option>
              <option value="25">25 km</option>
              <option value="50">50 km</option>
              <option value="100">100 km</option>
            </select>
          </label>

          <button type="submit" disabled={loading || !chosen}>
            {loading ? "Searching..." : "Find Nearby Shops"}
          </button>
        </form>

        {message && <p className="muted">{message}</p>}
      </div>

      {results.length > 0 && (
        <>
          <h2>Nearby Shops ({results.length})</h2>

          <div className="agency-grid">
            {results.map(shop => (
              <article className="card" key={shop.id}>
                <div className="row-between">
                  <h3>{shop.name}</h3>
<span className="tag">
  Map listing
</span>
                </div>

                <p>
  <b>Location:</b>{" "}
  {shop.address !== "Address not available"
    ? shop.address
    : "Location available on Google Maps"}
</p>

                <p>
                  <b>Distance:</b> {shop.distanceKm} km
                </p>
<p>
  <b>Material acceptance:</b>{" "}
  {shop.materialMatch === "tagged_match"
    ? "Material listed in OpenStreetMap"
    : "Contact shop to confirm"}
</p>

<p>
  <b>Phone:</b>{" "}
  {shop.phone ? (
    <a href={`tel:${shop.phone}`}>{shop.phone}</a>
  ) : (
    <a
      href={`https://www.google.com/search?q=${encodeURIComponent(
        shop.name + " phone number"
      )}`}
      target="_blank"
      rel="noopener noreferrer"
    >
      Find contact details
    </a>
  )}
</p>
                {shop.openingHours && (
                  <p>
                    <b>Opening hours:</b> {shop.openingHours}
                  </p>
                )}

                {shop.website && (
                  <p>
                    <a
                      href={shop.website}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Visit website
                    </a>
                  </p>
                )}

                <p className="muted">
                  Source: OpenStreetMap
                </p>

<a
  className="secondary"
  href={shop.mapsUrl}
  target="_blank"
  rel="noopener noreferrer"
>
  View on Google Maps
</a>
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  );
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
  const {user}=useAuth();
  const [items,setItems]=useState([]),[selected,setSelected]=useState(null),[bids,setBids]=useState([]);
  const [filter,setFilter]=useState("all"),[loading,setLoading]=useState(true),[bidsLoading,setBidsLoading]=useState(false);
  const [creating,setCreating]=useState(false),[busyBid,setBusyBid]=useState(""),[busyStatus,setBusyStatus]=useState(false);
  const [msg,setMsg]=useState(""),[error,setError]=useState(""),[conversationId,setConversationId]=useState("");

  async function load(preferredId=null){
    setLoading(true);setError("");
    try{
      const d=await api("/listings/mine");
      const rows=d.listings||[];setItems(rows);
      const next=rows.find(x=>x._id===preferredId)||rows.find(x=>x._id===selected?._id)||null;
      setSelected(next);
      if(next) await loadBids(next);
      else {setBids([]);setConversationId("");}
    }catch(e){setError(e.message||"Unable to load your listings.");}
    finally{setLoading(false);}
  }
  async function loadBids(listing){
    if(!listing){setBids([]);return;}
    setBidsLoading(true);setError("");
    try{
      const d=await api(`/listings/${listing._id}/bids`);setBids(d.bids||[]);
      if(listing.status==="accepted"){
        const c=await api("/conversations");
        const match=(c.conversations||[]).find(x=>String(x.listing?._id||x.listing)===String(listing._id));
        setConversationId(match?._id||"");
      }else setConversationId("");
    }catch(e){setError(e.message||"Unable to load bids for this listing.");}
    finally{setBidsLoading(false);}
  }
  useEffect(()=>{load();},[]);
  async function selectListing(listing){setSelected(listing);setMsg("");await loadBids(listing);}
  async function accept(bidId){
    if(!selected||busyBid)return;
    setBusyBid(bidId);setError("");setMsg("");
    try{
      const d=await api(`/bids/${bidId}/accept`,{method:"POST"});
      setMsg("Bid accepted. The other pending bids have been closed.");
      setConversationId(d.conversation?._id||"");
      await load(selected._id);
      if(d.conversation?._id)setConversationId(d.conversation._id);
    }catch(e){setError(e.message||"Could not accept this bid.");}
    finally{setBusyBid("");}
  }
  async function updateStatus(status){
    if(!selected||busyStatus)return;
    const promptText=status==="cancelled"?"Cancel this listing? Buyers will no longer be able to bid.":"Mark this listing as completed?";
    if(!window.confirm(promptText))return;
    setBusyStatus(true);setError("");setMsg("");
    try{
      await api(`/listings/${selected._id}/status`,{method:"PATCH",body:JSON.stringify({status})});
      setMsg(status==="cancelled"?"Listing cancelled.":"Listing marked as completed.");
      await load(selected._id);
    }catch(e){setError(e.message||"Unable to update listing status.");}
    finally{setBusyStatus(false);}
  }
  async function create(e){
    e.preventDefault();const form=e.currentTarget;const f=new FormData(form);
    const rawItems=String(f.get("items")||"");
    f.set("items",JSON.stringify(rawItems.split(",").map(x=>x.trim()).filter(Boolean)));
    setCreating(true);setError("");setMsg("");
    try{
      const d=await api("/listings",{method:"POST",body:f});
      form.reset();setMsg("Your listing was published successfully.");await load(d.listing?._id||null);
    }catch(err){setError(err.message||"Unable to create listing.");}
    finally{setCreating(false);}
  }
  const visible=items.filter(l=>filter==="all"||(filter==="closed"?["cancelled","expired"].includes(l.status):l.status===filter));
  const counts={all:items.length,open:items.filter(x=>x.status==="open").length,accepted:items.filter(x=>x.status==="accepted").length,completed:items.filter(x=>x.status==="completed").length,closed:items.filter(x=>["cancelled","expired"].includes(x.status)).length};
  if(!user)return <AuthRequired/>;
  return <section className="my-listings-page">
    <PageTitle title="My Listings" subtitle="Manage your waste listings, review buyer offers and follow accepted deals."/>
    <div className="listing-stats">
      <div className="stat-card"><span>Total listings</span><strong>{counts.all}</strong></div>
      <div className="stat-card"><span>Open for bids</span><strong>{counts.open}</strong></div>
      <div className="stat-card"><span>Accepted</span><strong>{counts.accepted}</strong></div>
      <div className="stat-card"><span>Completed</span><strong>{counts.completed}</strong></div>
    </div>
    <div className="card form-card my-create-card"><div className="row-between"><div><h2>Create a waste/scrap listing</h2><p className="muted">Describe the material clearly so buyers can make informed offers.</p></div></div>
      <form onSubmit={create} className="stack">
        <label>Listing title<input name="title" required maxLength="120" placeholder="e.g. Clean plastic bottles and aluminium scrap"/></label>
        <label>Description<textarea name="description" required maxLength="2500" rows="3" placeholder="Mention quantity, approximate weight, condition and any useful details."/></label>
        <div className="form-grid"><label>Category<select name="category" required>{categories.map(c=><option key={c}>{c}</option>)}</select></label><label>Condition<select name="condition"><option>Mixed</option><option>Reusable</option><option>Damaged</option><option>Scrap</option><option>Other</option></select></label><label>Starting bid (₹)<input name="startingBid" type="number" min="1" step="1" required placeholder="Enter minimum amount"/></label><label>Location<input name="locationText" maxLength="160" placeholder="Town / area"/></label></div>
        <label>Items in this group <span className="muted">(comma separated, optional)</span><input name="items" placeholder="Plastic bottles, aluminium cans, cardboard"/></label>
        <label>Photos <span className="muted">(up to 5 JPG, PNG or WebP images; max 5 MB each)</span><input name="photos" type="file" accept="image/jpeg,image/png,image/webp" multiple/></label>
        <div><button disabled={creating}>{creating?"Publishing…":"Publish listing"}</button></div>
      </form>
    </div>
    {msg&&<p className="notice" role="status">{msg}</p>}{error&&<p className="error" role="alert">{error}</p>}
    <div className="my-listings-heading row-between"><div><h2>Your listings</h2><p className="muted">Select a listing to view and manage its bids.</p></div><button className="secondary small" onClick={()=>load(selected?._id)} disabled={loading}>↻ Refresh</button></div>
    <div className="listing-filters">{[["all","All"],["open","Open"],["accepted","Accepted"],["completed","Completed"],["closed","Cancelled / expired"]].map(([key,label])=><button key={key} className={filter===key?"filter-chip active":"filter-chip"} onClick={()=>setFilter(key)}>{label} <span>{counts[key]}</span></button>)}</div>
    {loading?<div className="empty">Loading your listings…</div>:!visible.length?<div className="empty">{items.length?"No listings in this status.":"You haven't created any listings yet. Use the form above to publish your first listing."}</div>:
      <div className="my-listings-layout">
        <div className="my-listing-list">{visible.map(l=><button key={l._id} className={`my-listing-card ${selected?._id===l._id?"selected":""}`} onClick={()=>selectListing(l)}>
          {l.photos?.[0]&&<img src={imageUrl(l.photos[0])} alt=""/>}<div className="my-listing-card-body"><div className="row-between"><span className={`status-pill status-${l.status}`}>{l.status}</span><small>{l.createdAt?new Date(l.createdAt).toLocaleDateString():""}</small></div><b>{l.title}</b><small>{l.category} · {l.condition}</small><div className="row-between"><span>{l.bidCount||0} bids</span><strong>{money(l.highestBid||l.startingBid)}</strong></div></div>
        </button>)}</div>
        <div className="card my-bid-panel">
          {!selected?<div className="empty">Select one of your listings to see its details and bids.</div>:<>
            <div className="row-between"><span className={`status-pill status-${selected.status}`}>{selected.status}</span><small>Created {selected.createdAt?new Date(selected.createdAt).toLocaleDateString():"—"}</small></div>
            <h2>{selected.title}</h2><p>{selected.description}</p>
            <div className="listing-detail-grid"><div><span>Starting bid</span><b>{money(selected.startingBid)}</b></div><div><span>Highest bid</span><b>{money(selected.highestBid||selected.startingBid)}</b></div><div><span>Total bids</span><b>{selected.bidCount||0}</b></div><div><span>Location</span><b>{selected.locationText||"Not provided"}</b></div></div>
            {selected.items?.length>0&&<p><b>Items:</b> {selected.items.join(", ")}</p>}
            {selected.photos?.length>0&&<div className="photo-grid">{selected.photos.map(photo=><img key={photo} src={imageUrl(photo)} alt={selected.title}/>)}</div>}
            {selected.status==="accepted"&&<div className="notice"><b>Bid accepted.</b> {bids.find(b=>b.status==="accepted")?.buyer?.name?`Accepted buyer: ${bids.find(b=>b.status==="accepted").buyer.name}.`:"The selected buyer can now coordinate with you."} {conversationId&&<Link to={`/messages/${conversationId}`}>Open conversation →</Link>}</div>}
            <div className="row-between my-bids-heading"><h3>Received bids ({bids.length})</h3>{bidsLoading&&<small>Updating…</small>}</div>
            {bidsLoading?<p className="muted">Loading bids…</p>:!bids.length?<div className="empty compact">No bids have been received for this listing yet.</div>:<div className="received-bids">{bids.map(b=><div className="received-bid" key={b._id}><div><b>{b.buyer?.name||"Buyer"}</b><small>{b.createdAt?new Date(b.createdAt).toLocaleString():""}</small><span className={`status-pill status-${b.status}`}>{b.status.replace("_"," ")}</span></div><strong>{money(b.amount)}</strong>{selected.status==="open"&&b.status==="pending"&&<button className="small" disabled={!!busyBid} onClick={()=>accept(b._id)}>{busyBid===b._id?"Accepting…":"Accept bid"}</button>}</div>)}</div>}
            {selected.status==="open"&&<div className="listing-actions"><button className="secondary" disabled={busyStatus} onClick={()=>updateStatus("cancelled")}>Cancel listing</button></div>}
            {selected.status==="accepted"&&<div className="listing-actions"><button className="secondary" disabled={busyStatus} onClick={()=>updateStatus("completed")}>Mark as completed</button></div>}
          </>}
        </div>
      </div>}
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

function Profile(){
  const {user,updateUser}=useAuth();
  const [name,setName]=useState(user?.name||"");
  const [currentPassword,setCurrentPassword]=useState("");
  const [newPassword,setNewPassword]=useState("");
  const [confirmPassword,setConfirmPassword]=useState("");
  const [nameBusy,setNameBusy]=useState(false);
  const [passwordBusy,setPasswordBusy]=useState(false);
  const [nameMessage,setNameMessage]=useState("");
  const [passwordMessage,setPasswordMessage]=useState("");
  const [nameError,setNameError]=useState("");
  const [passwordError,setPasswordError]=useState("");

  async function saveName(e){
    e.preventDefault();setNameBusy(true);setNameMessage("");setNameError("");
    try{
      const d=await api("/auth/profile",{method:"PATCH",body:JSON.stringify({name})});
      updateUser(d.user);
      setName(d.user.name);
      setNameMessage("Your name has been updated.");
    }catch(err){setNameError(err.message||"Unable to update your name.");}
    finally{setNameBusy(false);}
  }

  async function changePassword(e){
    e.preventDefault();setPasswordMessage("");setPasswordError("");
    if(newPassword.length<8){setPasswordError("New password must be at least 8 characters.");return;}
    if(newPassword!==confirmPassword){setPasswordError("New passwords do not match.");return;}
    setPasswordBusy(true);
    try{
      const d=await api("/auth/change-password",{method:"PATCH",body:JSON.stringify({currentPassword,newPassword})});
      setPasswordMessage(d.message||"Password changed successfully.");
      setCurrentPassword("");setNewPassword("");setConfirmPassword("");
    }catch(err){setPasswordError(err.message||"Unable to change password.");}
    finally{setPasswordBusy(false);}
  }

  return <section className="auth-wrap">
    <div className="card form-card stack">
      <PageTitle title="My Profile" subtitle="Manage your EcoLoop account details and password."/>
      <form className="stack" onSubmit={saveName}>
        <h2>Personal information</h2>
        <label>Full name<input value={name} onChange={e=>setName(e.target.value)} maxLength="80" required/></label>
        <label>Email address<input type="email" value={user?.email||""} readOnly disabled/></label>
        <p className="muted">Your registered email address cannot be changed.</p>
        {nameMessage&&<p className="notice" role="status">{nameMessage}</p>}
        {nameError&&<p className="error" role="alert">{nameError}</p>}
        <button disabled={nameBusy||!name.trim()||name.trim()===user?.name}>{nameBusy?"Saving…":"Save name"}</button>
      </form>
      <hr/>
      <form className="stack" onSubmit={changePassword}>
        <h2>Change password</h2>
        <label>Current password<input type="password" autoComplete="current-password" value={currentPassword} onChange={e=>setCurrentPassword(e.target.value)} required/></label>
        <label>New password<input type="password" autoComplete="new-password" minLength="8" value={newPassword} onChange={e=>setNewPassword(e.target.value)} required/></label>
        <label>Confirm new password<input type="password" autoComplete="new-password" minLength="8" value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} required/></label>
        {passwordMessage&&<p className="notice" role="status">{passwordMessage}</p>}
        {passwordError&&<p className="error" role="alert">{passwordError}</p>}
        <button disabled={passwordBusy}>{passwordBusy?"Updating…":"Change password"}</button>
      </form>
    </div>
  </section>;
}

function AuthPage({mode}){
  const {login,user}=useAuth();const nav=useNavigate();const location=useLocation();const destination=location.state?.from?.pathname||"/";const [form,setForm]=useState({name:"",email:"",password:""});const [error,setError]=useState("");const [busy,setBusy]=useState(false);
  useEffect(()=>{if(user)nav(destination,{replace:true});},[user,destination,nav]);
  async function submit(e){e.preventDefault();setBusy(true);setError("");try{const d=await api(`/auth/${mode}`,{method:"POST",body:JSON.stringify(form)});login(d.token,d.user);nav(destination,{replace:true});}catch(e){setError(e.message);}finally{setBusy(false);}}
  return <section className="auth-wrap"><form className="card form-card stack" onSubmit={submit}><h1>{mode==="login"?"Sign in":"Create account"}</h1>{mode==="register"&&<label>Name<input required value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label>}<label>Email<input type="email" required value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/></label><label>Password<input type="password" minLength="8" required value={form.password} onChange={e=>setForm({...form,password:e.target.value})}/></label>{mode==="login"&&<p className="auth-forgot-link"><Link to="/forgot-password">Forgot password?</Link></p>}{error&&<p className="error" role="alert">{error}</p>}<button disabled={busy}>{busy?"Please wait…":mode==="login"?"Login":"Register"}</button><p>{mode==="login"?"New here? ":"Already registered? "}<Link to={mode==="login"?"/register":"/login"}>{mode==="login"?"Create an account":"Sign in"}</Link></p></form></section>;
}

function ForgotPassword(){
  const nav=useNavigate();
  const [step,setStep]=useState(1);
  const [email,setEmail]=useState("");
  const [otp,setOtp]=useState("");
  const [password,setPassword]=useState("");
  const [confirmPassword,setConfirmPassword]=useState("");
  const [message,setMessage]=useState("");
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);

  async function requestOtp(e){
    e.preventDefault();setBusy(true);setError("");setMessage("");
    try{
      const d=await api("/auth/forgot-password",{method:"POST",body:JSON.stringify({email})});
      setMessage(d.message||"If an account exists for this email, an OTP has been sent.");
      setStep(2);
    }catch(err){setError(err.message||"Unable to request an OTP.");}
    finally{setBusy(false);}
  }

  async function resendOtp(){
    setBusy(true);setError("");setMessage("");
    try{
      const d=await api("/auth/forgot-password",{method:"POST",body:JSON.stringify({email})});
      setMessage(d.message||"If an account exists for this email, an OTP has been sent.");
    }catch(err){setError(err.message||"Unable to resend OTP.");}
    finally{setBusy(false);}
  }

  async function resetPassword(e){
    e.preventDefault();setError("");setMessage("");
    if(password.length<8){setError("Password must be at least 8 characters.");return;}
    if(password!==confirmPassword){setError("Passwords do not match.");return;}
    setBusy(true);
    try{
      const d=await api("/auth/reset-password",{method:"POST",body:JSON.stringify({email,otp,newPassword:password})});
      setMessage(d.message||"Password reset successful. You can now sign in.");
      setStep(3);
    }catch(err){setError(err.message||"Unable to reset password.");}
    finally{setBusy(false);}
  }

  return <section className="auth-wrap">
    <div className="card form-card stack">
      <h1>Reset your password</h1>
      <p className="muted">{step===1?"Enter the email address linked to your EcoLoop account.":step===2?"Enter the 6-digit code sent to your email and choose a new password.":"Your password has been updated."}</p>
      <div className="forgot-step-indicator"><span className={step>=1?"active":""}>1. Email</span><span className={step>=2?"active":""}>2. Verify</span><span className={step>=3?"active":""}>3. Done</span></div>
      {step===1&&<form className="stack" onSubmit={requestOtp}>
        <label>Registered email<input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value.trim())} placeholder="you@example.com"/></label>
        {error&&<p className="error" role="alert">{error}</p>}
        <button disabled={busy}>{busy?"Sending…":"Send OTP"}</button>
      </form>}
      {step===2&&<form className="stack" onSubmit={resetPassword}>
        <label>Email<input type="email" value={email} readOnly/></label>
        <label>6-digit OTP<input inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength="6" required value={otp} onChange={e=>setOtp(e.target.value.replace(/\D/g,"").slice(0,6))} placeholder="Enter OTP"/></label>
        <label>New password<input type="password" autoComplete="new-password" minLength="8" required value={password} onChange={e=>setPassword(e.target.value)}/></label>
        <label>Confirm new password<input type="password" autoComplete="new-password" minLength="8" required value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)}/></label>
        {message&&<p className="muted" role="status">{message}</p>}
        {error&&<p className="error" role="alert">{error}</p>}
        <button disabled={busy||otp.length!==6}>{busy?"Updating…":"Reset password"}</button>
        <button type="button" className="secondary" disabled={busy} onClick={resendOtp}>Resend OTP</button>
        <button type="button" className="secondary" disabled={busy} onClick={()=>{setStep(1);setOtp("");setPassword("");setConfirmPassword("");setError("");setMessage("");}}>Use another email</button>
      </form>}
      {step===3&&<><p className="notice" role="status">{message}</p><button type="button" onClick={()=>nav("/login")}>Back to login</button></>}
      {step!==3&&<p><Link to="/login">← Back to login</Link></p>}
    </div>
  </section>;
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
