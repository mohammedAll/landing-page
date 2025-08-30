import { useEffect, useState } from "react";
import { MessageItem } from "@shared/api";
import { Search, Edit, Check, X, Trash2, Filter, Download, RefreshCw } from "lucide-react";
import {
  AdminPageHeader,
  AdminCard,
  AdminSection,
  AdminButton,
  AdminIconButton,
  AdminInput,
  AdminSelect,
  AdminBadge,
  AdminEmptyState
} from "@/components/admin/AdminUI";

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
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [filterCountry, setFilterCountry] = useState<string>("");
  const [filterType, setFilterType] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [editingId, setEditingId] = useState<string | null>(null);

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

  // Filter messages based on country, type, and search query
  useEffect(() => {
    let filtered = [...msgs];
    
    if (filterCountry) {
      filtered = filtered.filter(m => m.country === filterCountry);
    }
    
    if (filterType) {
      filtered = filtered.filter(m => m.type === filterType);
    }
    
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      filtered = filtered.filter(m => 
        m.name.toLowerCase().includes(query) ||
        m.email.toLowerCase().includes(query) ||
        m.subject.toLowerCase().includes(query) ||
        m.message.toLowerCase().includes(query) ||
        (m.mobile && m.mobile.includes(query))
      );
    }
    
    setFilteredMsgs(filtered);
  }, [msgs, filterCountry, filterType, searchQuery]);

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
      }
    } catch (error) {
      // Fallback to localStorage
      const arr = msgs.filter((m) => m.id !== id);
      setMsgs(arr);
      localStorage.setItem("contactMessages", JSON.stringify(arr));
      window.dispatchEvent(new CustomEvent("contact-messages-change"));
    }
  };

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds(new Set(filteredMsgs.map(m => m.id)));
    } else {
      setSelectedIds(new Set());
    }
  };

  const handleSelectMessage = (id: string, checked: boolean) => {
    const newSelected = new Set(selectedIds);
    if (checked) {
      newSelected.add(id);
    } else {
      newSelected.delete(id);
    }
    setSelectedIds(newSelected);
  };

  const bulkApprove = async () => {
    const promises = Array.from(selectedIds).map(id => approve(id, true));
    await Promise.all(promises);
    setSelectedIds(new Set());
  };

  const bulkDelete = async () => {
    const promises = Array.from(selectedIds).map(id => remove(id));
    await Promise.all(promises);
    setSelectedIds(new Set());
  };

  const truncateText = (text: string, maxLength: number) => {
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength) + "...";
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'long',
      year: 'numeric'
    });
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
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">Contact Messages</h2>
        <div className="text-sm text-gray-600">
          Total: {filteredMsgs.length} messages
        </div>
      </div>

      {/* Filters and Search */}
      <div className="bg-white p-4 rounded-lg border space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input
              type="text"
              placeholder="Quick search..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>

          {/* Country Filter */}
          <select
            value={filterCountry}
            onChange={(e) => setFilterCountry(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
          >
            <option value="">All Countries</option>
            {COUNTRIES.map((country) => (
              <option key={country.code} value={country.code}>
                {country.flag} {country.name}
              </option>
            ))}
          </select>

          {/* Type Filter */}
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
          >
            <option value="">All Types</option>
            {INQUIRY_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>

          {/* Recipient Email */}
          <input
            value={recipient}
            onChange={(e) => saveRecipient(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            placeholder="Recipient email"
          />
        </div>

        {/* Bulk Actions */}
        {selectedIds.size > 0 && (
          <div className="flex items-center gap-4 p-3 bg-blue-50 rounded-md">
            <span className="text-sm font-medium text-blue-900">
              {selectedIds.size} selected
            </span>
            <button
              onClick={bulkApprove}
              className="inline-flex items-center gap-1 px-3 py-1 bg-green-100 text-green-800 rounded-md text-sm hover:bg-green-200"
            >
              <Check className="h-4 w-4" />
              Approve All
            </button>
            <button
              onClick={bulkDelete}
              className="inline-flex items-center gap-1 px-3 py-1 bg-red-100 text-red-800 rounded-md text-sm hover:bg-red-200"
            >
              <Trash2 className="h-4 w-4" />
              Delete All
            </button>
          </div>
        )}
      </div>

      {/* Messages Table */}
      <div className="bg-white rounded-lg border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="p-3 text-left">
                  <input
                    type="checkbox"
                    checked={filteredMsgs.length > 0 && selectedIds.size === filteredMsgs.length}
                    onChange={(e) => handleSelectAll(e.target.checked)}
                    className="rounded border-gray-300"
                  />
                </th>
                <th className="p-3 text-left font-medium text-gray-900">ID</th>
                <th className="p-3 text-left font-medium text-gray-900">Country</th>
                <th className="p-3 text-left font-medium text-gray-900">Type</th>
                <th className="p-3 text-left font-medium text-gray-900">Name</th>
                <th className="p-3 text-left font-medium text-gray-900">Mobile</th>
                <th className="p-3 text-left font-medium text-gray-900">Subject</th>
                <th className="p-3 text-left font-medium text-gray-900">Message</th>
                <th className="p-3 text-left font-medium text-gray-900">Date</th>
                <th className="p-3 text-left font-medium text-gray-900">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {filteredMsgs.map((msg) => (
                <tr 
                  key={msg.id} 
                  className={`hover:bg-gray-50 ${!msg.read ? 'bg-blue-50' : ''}`}
                >
                  <td className="p-3">
                    <input
                      type="checkbox"
                      checked={selectedIds.has(msg.id)}
                      onChange={(e) => handleSelectMessage(msg.id, e.target.checked)}
                      className="rounded border-gray-300"
                    />
                  </td>
                  <td className="p-3 text-gray-900 font-mono text-xs">
                    {msg.id.substring(0, 8)}...
                  </td>
                  <td className="p-3">
                    <div className="flex items-center gap-2">
                      <span className="text-lg">{getCountryFlag(msg.country)}</span>
                      <span className="text-sm text-gray-600">
                        {msg.country || "N/A"}
                      </span>
                    </div>
                  </td>
                  <td className="p-3">
                    <span className="inline-flex items-center px-2 py-1 rounded-full text-xs bg-gray-100 text-gray-800">
                      {msg.type || "Other"}
                    </span>
                  </td>
                  <td className="p-3 font-medium text-gray-900">
                    <div>
                      <div>{msg.name}</div>
                      <div className="text-xs text-gray-500">{msg.email}</div>
                    </div>
                  </td>
                  <td className="p-3 text-gray-600">
                    {msg.mobile ? (
                      <a href={`tel:${msg.mobile}`} className="text-brand-600 hover:underline">
                        {msg.mobile}
                      </a>
                    ) : (
                      <span className="text-gray-400">—</span>
                    )}
                  </td>
                  <td className="p-3 text-gray-900 max-w-xs">
                    <div className="truncate" title={msg.subject}>
                      {truncateText(msg.subject, 30)}
                    </div>
                  </td>
                  <td className="p-3 text-gray-600 max-w-xs">
                    <div className="truncate" title={msg.message}>
                      {truncateText(msg.message, 40)}
                    </div>
                  </td>
                  <td className="p-3 text-gray-600 text-xs">
                    {formatDate(msg.at || Date.now().toString())}
                  </td>
                  <td className="p-3">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setEditingId(editingId === msg.id ? null : msg.id)}
                        className="p-1 text-blue-600 hover:bg-blue-100 rounded"
                        title="Edit"
                      >
                        <Edit className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => approve(msg.id, !msg.approved)}
                        className={`p-1 rounded ${
                          msg.approved 
                            ? 'text-orange-600 hover:bg-orange-100' 
                            : 'text-green-600 hover:bg-green-100'
                        }`}
                        title={msg.approved ? "Unapprove" : "Approve"}
                      >
                        {msg.approved ? <X className="h-4 w-4" /> : <Check className="h-4 w-4" />}
                      </button>
                      <button
                        onClick={() => remove(msg.id)}
                        className="p-1 text-red-600 hover:bg-red-100 rounded"
                        title="Delete"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {filteredMsgs.length === 0 && (
          <div className="p-8 text-center text-gray-500">
            <div className="text-4xl mb-4">📬</div>
            <div className="text-lg font-medium mb-2">No messages found</div>
            <div className="text-sm">
              {msgs.length === 0 
                ? "No messages have been received yet." 
                : "Try adjusting your search or filter criteria."}
            </div>
          </div>
        )}
      </div>

      {/* Status Indicators */}
      <div className="flex items-center gap-4 text-xs text-gray-600">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 bg-blue-100 rounded"></div>
          <span>Unread</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 bg-green-100 rounded"></div>
          <span>Approved</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 bg-gray-100 rounded"></div>
          <span>Read</span>
        </div>
      </div>
    </div>
  );
}
