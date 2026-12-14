# React Pagination Dropdown

A searchable, API-driven React dropdown with **server-side pagination**, **infinite scrolling**, **virtualized rendering**, and **debounced search**.

Package: `@gnnrao/react-pagination-dropdown`

## Features

- REST API loading with configurable field names and query parameters
- Infinite scrolling using `IntersectionObserver`
- Virtualized option list with configurable item and viewport heights
- Search with a 300 ms debounce
- Bearer token support
- Refresh button, selection callback, and original record access
- TypeScript interfaces

## Installation

```bash
npm install @gnnrao/react-pagination-dropdown
```

## Usage

> **Important:** The original implementation currently requires both `apiUrl` and `fetchPage` and runs both fetch mechanisms. Apply the single-fetch fix before using the API-only example below. With the fix, `fetchPage` and `apiUrl` should be optional alternatives.

### Built-in REST API mode (after single-fetch fix)

```tsx
import { PaginatedDropdown, type DropdownOption } from "@gnnrao/react-pagination-dropdown";

export default function EmployeePicker() {
  const handleSelect = (option: DropdownOption): void => {
    console.log("Selected employee:", option.id, option.label, option.raw);
  };

  return (
    <PaginatedDropdown
      apiUrl="https://api.example.com/employees"
      idKey="employeeId"
      labelKey="employeeName"
      dataKey="data"
      pageSize={50}
      label="Employee"
      placeholder="Search employees..."
      onSelect={handleSelect}
    />
  );
}
```

Expected example API response:

```json
{
  "data": [
    { "employeeId": 101, "employeeName": "Alex" },
    { "employeeId": 102, "employeeName": "Sam" }
  ]
}
```

The component also accepts a root-level JSON array. The built-in API mode requests `?page=1&limit=50&search=...` by default. Your API must implement pagination and filtering. A page with fewer than `pageSize` records is treated as the last page.

### Custom page-loading mode (after single-fetch fix)

```tsx
import { useCallback } from "react";
import {
  PaginatedDropdown,
  type DropdownOption,
} from "@gnnrao/react-pagination-dropdown";

interface PageResult {
  items: DropdownOption[];
  hasMore: boolean;
}

export default function CustomPicker() {
  const fetchPage = useCallback(async (page: number, query: string): Promise<PageResult> => {
    const params = new URLSearchParams({ page: String(page), search: query });
    const response = await fetch(`/api/options?${params.toString()}`);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return (await response.json()) as PageResult;
  }, []);

  return (
    <PaginatedDropdown
      fetchPage={fetchPage}
      onSelect={(option: DropdownOption) => console.log(option)}
    />
  );
}
```

The custom endpoint must return `{ items: DropdownOption[], hasMore: boolean }`.

## Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `apiUrl` | `string` | Required in original code | REST endpoint; optional after single-fetch fix |
| `fetchPage` | `(page: number, query: string) => Promise<{ items: DropdownOption[]; hasMore: boolean }>` | Required in original code | Custom loader; optional after single-fetch fix |
| `onSelect` | `(option: DropdownOption) => void` | Required | Selection callback |
| `apiMethod` | `string` | `"GET"` | HTTP method; no request body support |
| `token` | `string` | None | Authorization Bearer token |
| `idKey` | `string` | `"id"` | ID field in API record |
| `labelKey` | `string` | `"name"` | Display field in API record |
| `dataKey` | `string` | `"data"` | Wrapped array property |
| `pageParam` | `string` | `"page"` | Page query parameter |
| `searchParam` | `string` | `"search"` | Search query parameter |
| `pageSize` | `number` | `50` | Requested records per page (`limit` parameter) |
| `placeholder` | `string` | `"Select an option..."` | Trigger placeholder |
| `itemHeight` | `number` | `36` | Option height in pixels |
| `maxHeight` | `number` | `250` | Dropdown viewport height in pixels |
| `label` | `string` | None | Field label |
| `required` | `boolean` | `false` | Displays an asterisk; not form validation |
| `className` | `string` | `""` | Container CSS class |
| `labelClassName` | `string` | `""` | Label CSS class |
| `refreshClassName` | `string` | `""` | Trigger button CSS class (despite its name) |

## Selected option

```ts
export interface DropdownOption {
  id: string | number;
  label: string;
  raw?: Record<string, any>;
}
```

In built-in API mode, `raw` contains the original record. The refresh button resets the list and reloads the current search filter.

## Current limitations

- **Before applying the single-fetch fix**, both custom and built-in fetch effects run, causing competing requests.
- The dropdown does not expose a controlled selected-value prop.
- `required` is visual only; full keyboard listbox behavior is not implemented.
- API errors are logged to the console, not displayed in the UI.
- Client-side rendering is assumed (`window`, `document`, and `IntersectionObserver`).

## Development

```bash
npm install
npm run build
```

## License

See the repository's license file, if provided.
