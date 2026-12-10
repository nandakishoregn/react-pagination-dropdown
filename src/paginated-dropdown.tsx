import React, {
  useState,
  useEffect,
  useRef,
  useMemo,
  useCallback,
  useId,
} from "react";

export interface DropdownOption {
  id: string | number;
  label: string;
  raw?: Record<string, any>; // Keeps original API record if needed on select
}

export interface PaginatedDropdownProps {
  fetchPage: (
    page: number,
    query: string
  ) => Promise<{ items: DropdownOption[]; hasMore: boolean }>;
  onSelect: (option: DropdownOption) => void;
  apiUrl: string;
  apiMethod?: string;
  token?: string;
  idKey?: string; // JSON key for option ID (default: 'id')
  labelKey?: string; // JSON key for option display text (default: 'name')
  dataKey?: string; // JSON key containing the array if response is wrapped (e.g., 'data' or 'items')
  pageParam?: string; // Query param name for page (default: 'page')
  searchParam?: string; // Query param name for search (default: 'search')
  pageSize?: number; // Records per page (default: 50)
  placeholder?: string;
  itemHeight?: number;
  maxHeight?: number;
  label?: string;
  required?: boolean;
  className?: string;
  labelClassName?: string;
  refreshClassName?: string;
}

export const PaginatedDropdown: React.FC<PaginatedDropdownProps> = ({
  apiUrl,
  apiMethod = "GET",
  token,
  idKey = "id",
  labelKey = "name",
  dataKey = "data",
  pageParam = "page",
  searchParam = "search",
  pageSize = 50,
  label,
  className = "",
  labelClassName = "",
  refreshClassName = "",
  required = false,
  fetchPage,
  onSelect,
  placeholder = "Select an option...",
  itemHeight = 36,
  maxHeight = 250,
}) => {
  const triggerId = useId();

  const [isOpen, setIsOpen] = useState(false);
  const [selected, setSelected] = useState<DropdownOption | null>(null);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  // Pagination & Data state
  const [items, setItems] = useState<DropdownOption[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(false);

  // Virtualization scroll state
  const [scrollTop, setScrollTop] = useState(0);
  const [refreshKey, setRefreshKey] = useState(0);

  const scrollContainerRef = useRef<HTMLDivElement>(null); // Add ref for scroll container
  const requestIdRef = useRef(0); // Tracks latest request to avoid race conditions
  const containerRef = useRef<HTMLDivElement>(null);
  const loaderRef = useRef<HTMLDivElement>(null);
  const isFirstRender = useRef(true);

  // Reset to page 1 and re-fetch current filter
  const handleRefresh = useCallback(() => {
    setPage(1);
    setItems([]);
    setHasMore(true);
    setScrollTop(0);
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
    setRefreshKey((prev) => prev + 1);
  }, []);

  console.log("props : labelKey", labelKey);
  console.log("props : dataKey", dataKey);
  console.log("props : idKey", idKey);
  console.log("props : apiMethod", apiMethod);

  // 1. Debounce search input (skip initial mount so page stays 1 on open)
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
      setItems([]);
      setHasMore(true);
      setScrollTop(0);
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTop = 0;
      }
      setRefreshKey((prev) => prev + 1);
    }, 300);

    return () => clearTimeout(timer);
  }, [search]);

  // 2. Fetch records without blocking new search queries
  useEffect(() => {
    if (!isOpen || !hasMore) return;

    const currentRequestId = ++requestIdRef.current;
    setLoading(true);
    console.log("useEffet - page", page);

    fetchPage(page, debouncedSearch)
      .then((res) => {
        // Ignore stale responses if user typed something newer
        if (currentRequestId !== requestIdRef.current) return;
        console.log("useEffet - debouncedSearch", debouncedSearch);
        console.log("useEffet - res", res);

        setItems((prev) => (page === 1 ? res.items : [...prev, ...res.items]));
        setHasMore(res.hasMore);
      })
      .finally(() => {
        if (currentRequestId === requestIdRef.current) {
          setLoading(false);
        }
      });
  }, [isOpen, page, debouncedSearch, fetchPage, hasMore, refreshKey]);

  // 2. Fetch records from apiUrl using token and dynamic property mapping
  useEffect(() => {
    if (!isOpen || !hasMore) return;

    const currentRequestId = ++requestIdRef.current;
    setLoading(true);

    const url = new URL(apiUrl, window.location.origin);
    url.searchParams.set(pageParam, String(page));
    url.searchParams.set("limit", String(pageSize));
    if (debouncedSearch) {
      url.searchParams.set(searchParam, debouncedSearch);
    }

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (token) {
      headers["Authorization"] = token.startsWith("Bearer ")
        ? token
        : `Bearer ${token}`;
    }

    fetch(url.toString(), { method: apiMethod, headers })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const text = await res.text();
        let parsed = JSON.parse(text);
        // Handle double-stringified JSON if returned by backend
        if (typeof parsed === "string") {
          parsed = JSON.parse(parsed);
        }
        return parsed;
      })
      .then((parsed) => {
        if (currentRequestId !== requestIdRef.current) return;

        // Extract array whether root is an array or wrapped under dataKey
        const rawList: Record<string, any>[] = Array.isArray(parsed)
          ? parsed
          : parsed?.[dataKey] ?? [];

        const mappedItems: DropdownOption[] = rawList.map((record) => ({
          id: record[idKey],
          label: String(record[labelKey] ?? ""),
          raw: record,
        }));

        setItems((prev) =>
          page === 1 ? mappedItems : [...prev, ...mappedItems]
        );
        setHasMore(mappedItems.length >= pageSize);
      })
      .catch((err) => {
        if (currentRequestId === requestIdRef.current) {
          console.error("Dropdown fetch error:", err);
          setHasMore(false);
        }
      })
      .finally(() => {
        if (currentRequestId === requestIdRef.current) {
          setLoading(false);
        }
      });
  }, [
    isOpen,
    page,
    debouncedSearch,
    apiUrl,
    token,
    idKey,
    labelKey,
    dataKey,
    pageParam,
    searchParam,
    pageSize,
    hasMore,
    refreshKey,
  ]);

  // 3. IntersectionObserver: only fetch next page if items already exist
  useEffect(() => {
    if (!isOpen) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (
          entries[0].isIntersecting &&
          hasMore &&
          !loading &&
          items.length > 0 // <-- Prevents jumping to page 2 when items are cleared
        ) {
          setPage((prev) => prev + 1);
        }
      },
      {
        root: scrollContainerRef.current, // Scope observation to the dropdown container
        threshold: 0.1,
      }
    );

    if (loaderRef.current) observer.observe(loaderRef.current);
    return () => observer.disconnect();
  }, [isOpen, hasMore, loading, items.length]);

  // 4. Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Scroll to the selected item when the dropdown opens
  useEffect(() => {
    if (!isOpen || !selected) return;

    const selectedIndex = items.findIndex((item) => item.id === selected.id);
    if (selectedIndex !== -1 && scrollContainerRef.current) {
      // Center the selected item in the dropdown viewport
      const targetScrollTop = Math.max(
        0,
        selectedIndex * itemHeight - maxHeight / 2 + itemHeight / 2
      );
      scrollContainerRef.current.scrollTop = targetScrollTop;
      setScrollTop(targetScrollTop);
    }
  }, [isOpen, selected, items, itemHeight, maxHeight]);

  // Single Virtualization calculation block
  const { visibleItems, offsetY, totalHeight } = useMemo(() => {
    const overscan = 5;
    const startIndex = Math.max(
      0,
      Math.floor(scrollTop / itemHeight) - overscan
    );
    const visibleCount = Math.ceil(maxHeight / itemHeight) + overscan * 2;
    const endIndex = Math.min(items.length, startIndex + visibleCount);

    return {
      visibleItems: items.slice(startIndex, endIndex),
      offsetY: startIndex * itemHeight,
      totalHeight: items.length * itemHeight,
    };
  }, [items, scrollTop, itemHeight, maxHeight]);

  const handleSelect = useCallback(
    (option: DropdownOption) => {
      setSelected(option);
      onSelect(option);
      setIsOpen(false);
    },
    [onSelect]
  );

  return (
    <div
      ref={containerRef}
      className={className}
      style={{ position: "relative", width: 300, fontFamily: "sans-serif" }}
    >
      {/* Field Label Above Dropdown */}
      {label && (
        <label
          htmlFor={triggerId}
          className={labelClassName}
          style={{
            display: "block",
            marginBottom: 6,
            fontSize: 14,
            fontWeight: 500,
            color: "#333",
            float: "left",
          }}
        >
          {label}
          {required && (
            <span style={{ color: "#d93025", marginLeft: 4 }}>*</span>
          )}
        </label>
      )}

      {/* Trigger Button */}
      <button
        type="button"
        className={refreshClassName}
        onClick={() => setIsOpen((prev) => !prev)}
        style={{
          width: "100%",
          padding: "8px 12px",
          textAlign: "left",
          border: "1px solid #ccc",
          borderRadius: 6,
          background: "#fff",
          cursor: "pointer",
        }}
      >
        {selected ? selected.label : placeholder}
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div
          style={{
            position: "absolute",
            top: "100%",
            left: 0,
            right: 0,
            marginTop: 4,
            border: "1px solid #ccc",
            borderRadius: 6,
            background: "#fff",
            boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
            zIndex: 1000,
          }}
        >
          {/* Search Input + Refresh Button */}
          <div
            style={{
              padding: 8,
              borderBottom: "1px solid #eee",
              display: "flex",
              gap: 6,
              alignItems: "center",
            }}
          >
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search records..."
              style={{
                flex: 1,
                padding: "6px 8px",
                boxSizing: "border-box",
                border: "1px solid #ddd",
                borderRadius: 4,
              }}
            />
            <button
              type="button"
              onClick={handleRefresh}
              disabled={loading}
              title="Refresh records"
              aria-label="Refresh records"
              style={{
                padding: "6px 8px",
                border: "1px solid #ddd",
                borderRadius: 4,
                background: "#f9f9f9",
                cursor: loading ? "not-allowed" : "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M21 2v6h-6" />
                <path d="M3 12a9 9 0 0 1 15-6.7L21 8" />
                <path d="M3 22v-6h6" />
                <path d="M21 12a9 9 0 0 1-15 6.7L3 16" />
              </svg>
            </button>
          </div>

          {/* Virtualized Scroll Container */}
          {/* <div
              onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
              style={{ maxHeight, overflowY: 'auto', position: 'relative' }}
            > */}
          <div
            ref={scrollContainerRef}
            onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
            style={{ maxHeight, overflowY: "auto", position: "relative" }}
          >
            <div style={{ height: totalHeight, position: "relative" }}>
              <div style={{ transform: `translateY(${offsetY}px)` }}>
                {visibleItems.map((item) => (
                  <div
                    key={item.id}
                    onClick={() => handleSelect(item)}
                    style={{
                      height: itemHeight,
                      lineHeight: `${itemHeight}px`,
                      padding: "0 12px",
                      cursor: "pointer",
                      backgroundColor:
                        selected?.id === item.id ? "#eef6ff" : "transparent",
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
                  >
                    {item.label}
                  </div>
                ))}
              </div>
            </div>

            {/* Sentinel Element for Infinite Scroll */}
            <div
              ref={loaderRef}
              style={{
                padding: "8px",
                textAlign: "center",
                fontSize: 12,
                color: "#666",
              }}
            >
              {loading
                ? "Loading more..."
                : !hasMore && items.length === 0
                ? "No results found"
                : ""}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
