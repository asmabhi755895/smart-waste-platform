const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
export function getToken(){ return localStorage.getItem("sw_token"); }
export function setSession(token,user){ localStorage.setItem("sw_token",token); localStorage.setItem("sw_user",JSON.stringify(user)); }
export function clearSession(){ localStorage.removeItem("sw_token"); localStorage.removeItem("sw_user"); }
export function getUser(){ try{return JSON.parse(localStorage.getItem("sw_user"));}catch{return null;} }
export async function api(path, options={}) {
  const headers = { ...(options.headers || {}) };
  if (!(options.body instanceof FormData)) headers["Content-Type"] = "application/json";
  if (getToken()) headers.Authorization = `Bearer ${getToken()}`;
  const response = await fetch(`${API}${path}`, { ...options, headers });
  const data = await response.json().catch(()=>({}));
  if (!response.ok) throw new Error(data.message || "Request failed");
  return data;
}
export function imageUrl(path){
  if(!path) return "";
  if(/^https?:\/\//i.test(path)) return path;
  const base = API.replace(/\/api\/?$/, "");
  return `${base}${path}`;
}
export const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || "http://localhost:5000";
