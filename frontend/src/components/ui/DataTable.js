'use client';

import { useState, useMemo } from 'react';
import Table from './Table';
import Pagination from './Pagination';
import SearchInput from './SearchInput';

export default function DataTable({ columns, data = [], loading, pageSize = 10, onSort, searchPlaceholder = 'Search...' }) {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [sortField, setSortField] = useState(null);
  const [sortDirection, setSortDirection] = useState('asc');

  const filtered = useMemo(() => {
    if (!search) return data;
    const q = search.toLowerCase();
    return data.filter((row) =>
      columns.some((col) => {
        const val = row[col.key];
        return val != null && String(val).toLowerCase().includes(q);
      })
    );
  }, [data, search, columns]);

  const totalPages = Math.ceil(filtered.length / pageSize);
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  const handleSort = (field, dir) => {
    setSortField(field);
    setSortDirection(dir);
    onSort?.(field, dir);
  };

  return (
    <div className="space-y-4">
      <SearchInput value={search} onChange={(val) => { setSearch(val); setPage(1); }} placeholder={searchPlaceholder} className="max-w-sm" />
      <Table columns={columns} data={paginated} loading={loading} onSort={handleSort} sortField={sortField} sortDirection={sortDirection} />
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Showing {Math.min((page - 1) * pageSize + 1, filtered.length)} to{' '}
          {Math.min(page * pageSize, filtered.length)} of {filtered.length}
        </p>
        <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
      </div>
    </div>
  );
}
