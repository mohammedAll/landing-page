import { useEffect, useState } from "react";
import { MessageItem } from "@shared/api";

interface Msg extends MessageItem {}

const COUNTRIES = [
  { code: "US", name: "United States", flag: "🇺🇸" },
  { code: "GB", name: "United Kingdom", flag: "🇬🇧" },
  { code: "CA", name: "Canada", flag: "🇨🇦" },
  { code: "AU", name: "Australia", flag: "🇦🇺" },
  { code: "DE", name: "Germany", flag: "🇩🇪" },
  { code: "FR", name: "France", flag: "🇫🇷" },
  { code: "ES", name: "Spain", flag: "🇪🇸" },
  { code: "IT", name: "Italy", flag: "🇮🇹" },
  { code: "JP", name: "Japan", flag: "🇯🇵" },
  { code: "CN", name: "China", flag: "🇨🇳" },
  { code: "IN", name: "India", flag: "🇮🇳" },
  { code: "BR", name: "Brazil", flag: "🇧🇷" },
  { code: "MX", name: "Mexico", flag: "🇲🇽" },
  { code: "AE", name: "United Arab Emirates", flag: "🇦🇪" },
  { code: "SA", name: "Saudi Arabia", flag: "🇸🇦" },
  { code: "EG", name: "Egypt", flag: "🇪🇬" },
];

const INQUIRY_TYPES = [
  "General Inquiry",
  "Support Request",
  "Sales Question",
  "Partnership",
  "Technical Issue",
  "Feature Request",
  "Bug Report",
  "Other",
];

function getCountryFlag(countryCode?: string): string {
  const country = COUNTRIES.find(c => c.code === countryCode);
  return country ? country.flag : "🌍";
}

function getCountryName(countryCode?: string): string {
  const country = COUNTRIES.find(c => c.code === countryCode);
  return country ? country.name : countryCode || "Unknown";
}

export default function ContactAdmin() {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [filteredMsgs, setFilteredMsgs] = useState<Msg[]>([]);
  const [selected, setSelected] = useState<Msg | null>(null);
  const [filterCountry, setFilterCountry] = useState<string>("");
  const [filterType, setFilterType] = useState<string>("");

  const load = async () => {
    try {
      // First try to load from API
      const response = await fetch("/api/messages");
      if (response.ok) {
        const data = await response.json();
        setMsgs(data.items || []);
      } else {
        // Fallback to localStorage
        setMsgs(JSON.parse(localStorage.getItem("contactMessages") || "[]"));
      }
    } catch {
      // Fallback to localStorage
      setMsgs(JSON.parse(localStorage.getItem("contactMessages") || "[]"));
    }
  };

  // Filter messages based on country and type
  useEffect(() => {
    let filtered = [...msgs];
    if (filterCountry) {
      filtered = filtered.filter(m => m.country === filterCountry);
    }
    if (filterType) {
      filtered = filtered.filter(m => m.type === filterType);
    }
    setFilteredMsgs(filtered);
  }, [msgs, filterCountry, filterType]);

  useEffect(() => {
    load();
    const onAny = () => load();
    window.addEventListener("storage", onAny);
    window.addEventListener("contact-messages-change", onAny as any);

    // Set up polling for real-time updates
    const interval = setInterval(load, 5000); // Check for updates every 5 seconds

    return () => {
      window.removeEventListener("storage", onAny);
      window.removeEventListener("contact-messages-change", onAny as any);
      clearInterval(interval);
    };
  }, []);

  const mark = async (id: string, read: boolean) => {
    try {
      const response = await fetch(`/api/messages/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ read }),
      });
      if (response.ok) {
        load(); // Reload to get updated data
      }
    } catch (error) {
      // Fallback to localStorage
      const arr = msgs.map((m) => (m.id === id ? { ...m, read } : m));
      setMsgs(arr);
      localStorage.setItem("contactMessages", JSON.stringify(arr));
      window.dispatchEvent(new CustomEvent("contact-messages-change"));
    }
  };

  const approve = async (id: string, approved: boolean) => {
    try {
      const response = await fetch(`/api/messages/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ approved }),
      });
      if (response.ok) {
        load(); // Reload to get updated data
      }
    } catch (error) {
      console.error("Failed to update approval status:", error);
    }
  };

  const remove = async (id: string) => {
    try {
      const response = await fetch(`/api/messages/${id}`, {
        method: "DELETE",
      });
      if (response.ok) {
        load(); // Reload to get updated data
        if (selected?.id === id) {
          setSelected(null);
        }
      }
    } catch (error) {
      // Fallback to localStorage
      const arr = msgs.filter((m) => m.id !== id);
      setMsgs(arr);
      localStorage.setItem("contactMessages", JSON.stringify(arr));
      window.dispatchEvent(new CustomEvent("contact-messages-change"));
      if (selected?.id === id) {
        setSelected(null);
      }
    }
  };

  const markAllRead = async () => {
    // Update all messages to read = true
    const promises = msgs.filter(m => !m.read).map(m => mark(m.id, true));
    await Promise.all(promises);
  };

  const [recipient, setRecipient] = useState<string>(() => {
    try {
      return (
        JSON.parse(localStorage.getItem("site-config-v1") || "{}")?.settings
          ?.contactEmail || ""
      );
    } catch {
      return "";
    }
  });
  const saveRecipient = (v: string) => {
    setRecipient(v);
    try {
      const cfg = JSON.parse(localStorage.getItem("site-config-v1") || "{}");
      cfg.settings = { ...(cfg.settings || {}), contactEmail: v };
      localStorage.setItem("site-config-v1", JSON.stringify(cfg));
      window.dispatchEvent(
        new CustomEvent("site-config-change", { detail: cfg }),
      );
    } catch {}
  };
  return (
    <div className="grid grid-cols-1 xl:grid-cols-[400px_1fr] gap-4 lg:gap-6">
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-semibold">Messages ({filteredMsgs.length})</h2>
          <button
            onClick={markAllRead}
            className="text-xs px-2 py-1 rounded bg-neutral-100 hover:bg-neutral-200"
          >
            Mark all read
          </button>
        </div>

        {/* Filters */}
        <div className="mb-4 space-y-2">
          <div className="flex items-center gap-2">
            <label className="text-sm w-20">Country:</label>
            <select
              value={filterCountry}
              onChange={(e) => setFilterCountry(e.target.value)}
              className="border rounded px-2 py-1 text-sm flex-1"
            >
              <option value="">All Countries</option>
              {COUNTRIES.map((country) => (
                <option key={country.code} value={country.code}>
                  {country.flag} {country.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-sm w-20">Type:</label>
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="border rounded px-2 py-1 text-sm flex-1"
            >
              <option value="">All Types</option>
              {INQUIRY_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mb-3 flex items-center gap-2">
          <label className="text-sm">Recipient email:</label>
          <input
            value={recipient}
            onChange={(e) => saveRecipient(e.target.value)}
            className="border rounded px-2 py-1 text-sm flex-1"
            placeholder="you@company.com"
          />
        </div>

        <div className="bg-white rounded border divide-y max-h-[60vh] overflow-y-auto">
          {filteredMsgs.map((m) => (
            <button
              key={m.id}
              onClick={() => setSelected(m)}
              className={`w-full text-left p-3 hover:bg-gray-50 ${!m.read ? "bg-blue-50" : ""} ${selected?.id === m.id ? "ring-2 ring-brand-500" : ""}`}
            >
              <div className="flex items-center justify-between mb-1">
                <div className="font-medium text-sm">{m.name}</div>
                <div className="text-xs text-neutral-500">
                  {new Date(m.at || Date.now()).toLocaleDateString()}
                </div>
              </div>
              <div className="text-sm text-neutral-700 mb-1">{m.subject}</div>
              <div className="flex items-center gap-2 text-xs">
                {m.country && (
                  <span>{getCountryFlag(m.country)} {getCountryName(m.country)}</span>
                )}
                {m.type && (
                  <span className="bg-gray-100 px-1 rounded">{m.type}</span>
                )}
              </div>
              <div className="flex items-center gap-1 mt-1">
                {!m.read && (
                  <span className="text-[10px] px-1.5 py-0.5 bg-blue-600 text-white rounded">
                    NEW
                  </span>
                )}
                {m.approved && (
                  <span className="text-[10px] px-1.5 py-0.5 bg-green-600 text-white rounded">
                    APPROVED
                  </span>
                )}
              </div>
            </button>
          ))}
          {filteredMsgs.length === 0 && (
            <div className="p-4 text-sm text-neutral-600">
              {msgs.length === 0 ? "No messages yet." : "No messages match the selected filters."}
            </div>
          )}
        </div>
      </div>
      <div>
        {selected ? (
          <div className="bg-white rounded border p-6 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-xl font-semibold mb-2">{selected.subject}</h3>
                <div className="flex items-center gap-4 text-sm text-neutral-600">
                  <span>ID: {selected.id}</span>
                  <span>{new Date(selected.at || Date.now()).toLocaleString()}</span>
                  {!selected.read && (
                    <span className="px-2 py-1 bg-blue-100 text-blue-800 rounded text-xs">
                      UNREAD
                    </span>
                  )}
                  {selected.approved && (
                    <span className="px-2 py-1 bg-green-100 text-green-800 rounded text-xs">
                      APPROVED
                    </span>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => mark(selected.id, !selected.read)}
                  className="text-xs px-3 py-1 rounded bg-neutral-100 hover:bg-neutral-200"
                >
                  {selected.read ? "Mark Unread" : "Mark Read"}
                </button>
                <button
                  onClick={() => approve(selected.id, !selected.approved)}
                  className={`text-xs px-3 py-1 rounded ${
                    selected.approved
                      ? "bg-orange-100 hover:bg-orange-200 text-orange-800"
                      : "bg-green-100 hover:bg-green-200 text-green-800"
                  }`}
                >
                  {selected.approved ? "Unapprove" : "Approve"}
                </button>
                <button
                  onClick={() => remove(selected.id)}
                  className="text-xs px-3 py-1 rounded bg-red-100 hover:bg-red-200 text-red-800"
                >
                  Delete
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-gray-50 rounded">
              <div>
                <label className="text-sm font-medium text-gray-600">Name</label>
                <div className="font-medium">{selected.name}</div>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-600">Email</label>
                <div>
                  <a href={`mailto:${selected.email}`} className="text-brand-600 underline">
                    {selected.email}
                  </a>
                </div>
              </div>
              {selected.country && (
                <div>
                  <label className="text-sm font-medium text-gray-600">Country</label>
                  <div>{getCountryFlag(selected.country)} {getCountryName(selected.country)}</div>
                </div>
              )}
              {selected.type && (
                <div>
                  <label className="text-sm font-medium text-gray-600">Type</label>
                  <div>{selected.type}</div>
                </div>
              )}
              {selected.mobile && (
                <div>
                  <label className="text-sm font-medium text-gray-600">Mobile</label>
                  <div>
                    <a href={`tel:${selected.mobile}`} className="text-brand-600 underline">
                      {selected.mobile}
                    </a>
                  </div>
                </div>
              )}
            </div>

            <div>
              <label className="text-sm font-medium text-gray-600 block mb-2">Message</label>
              <div className="p-4 bg-gray-50 rounded min-h-[120px]">
                <p className="text-sm whitespace-pre-wrap leading-relaxed">{selected.message}</p>
              </div>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded border p-6 text-center text-neutral-600">
            <div className="text-lg mb-2">📬</div>
            <div>Select a message to view details</div>
          </div>
        )}
      </div>
    </div>
  );
}
