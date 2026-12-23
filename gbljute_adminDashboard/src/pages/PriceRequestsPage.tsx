import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useDeletePriceRequestMutation, useGetPriceRequestsQuery } from '@/services/api';
import {
  Alert,
  Badge,
  Button,
  Card,
  IconButton,
  PageHeader,
  Pagination,
  Table,
  TableContainer,
  TableEmpty,
  TableSkeleton,
  Td,
  Th,
  useConfirm,
} from '@/components/ui';
import { EditOnly } from '@/components/auth/ReadOnly';
import { PRICE_REQUEST_STATUS } from '@/components/sourcing/status';
import { getErrorMessage } from '@/utils';
import type { PriceRequestStatus, PriceRequestSummary } from '@/types';

const PAGE_SIZE = 20;
const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const FILTERS: Array<{ value: PriceRequestStatus | ''; label: string }> = [
  { value: '', label: 'All' },
  { value: 'draft', label: 'Drafts' },
  { value: 'sent', label: 'Sent' },
  { value: 'closed', label: 'Closed' },
];

/** Price requests to factories: pick products, then download one Excel per factory. */
export function PriceRequestsPage() {
  const navigate = useNavigate();
  const confirm = useConfirm();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<PriceRequestStatus | ''>('');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [deleteRequest] = useDeletePriceRequestMutation();

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const { data, isLoading, isFetching, isError, refetch } = useGetPriceRequestsQuery({
    page,
    limit: PAGE_SIZE,
    status: status || undefined,
    search: search || undefined,
  });
  const rows = data?.data.data ?? [];
  const total = data?.data.total ?? 0;

  const remove = async (request: PriceRequestSummary) => {
    const ok = await confirm({
      title: `Delete ${request.number}?`,
      message: 'The request and its product list are removed. Excel files you already sent are not affected.',
      confirmLabel: 'Delete request',
      danger: true,
    });
    if (!ok) return;
    try {
      await deleteRequest(request._id).unwrap();
      toast.success(`${request.number} deleted`);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not delete the request'));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Price requests"
        description="Ask factories for prices: choose products, then download a neutral Excel file for each factory. Prices are in USD, FOB."
        breadcrumbs={[{ label: 'Sourcing' }, { label: 'Price requests' }]}
        actions={
          <EditOnly>
            <Button icon="plus" onClick={() => navigate('/price-requests/new')}>New price request</Button>
          </EditOnly>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-border-default bg-surface-card p-1" role="group" aria-label="Filter by status">
          {FILTERS.map((filter) => (
            <button
              key={filter.value || 'all'}
              type="button"
              aria-pressed={status === filter.value}
              onClick={() => { setStatus(filter.value); setPage(1); }}
              className={`rounded-md px-3 py-1.5 text-sm ${status === filter.value ? 'bg-accent-muted font-medium text-accent' : 'text-secondary-text hover:text-primaryText'}`}
            >
              {filter.label}
            </button>
          ))}
        </div>
        <input
          type="search"
          className="input-base w-full sm:w-72"
          placeholder="Search number, title or factory"
          aria-label="Search price requests"
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
        />
      </div>

      {isError && (
        <Alert tone="danger" title="Could not load the price requests" action={<Button size="sm" variant="secondary" onClick={() => refetch()}>Try again</Button>}>
          Check your connection and try again.
        </Alert>
      )}

      <Card>
        {isLoading ? (
          <TableSkeleton rows={5} columns={6} />
        ) : (
          <TableContainer label="Price requests">
            <Table>
              <thead>
                <tr>
                  <Th>Request</Th>
                  <Th>Lines</Th>
                  <Th>Factories</Th>
                  <Th>Reply by</Th>
                  <Th>Status</Th>
                  <Th align="right"><span className="sr-only">Actions</span></Th>
                </tr>
              </thead>
              <tbody className={isFetching ? 'opacity-60' : undefined}>
                {rows.length === 0 ? (
                  <TableEmpty
                    colSpan={6}
                    icon="fileText"
                    title={search || status ? 'No matching price requests' : 'No price requests yet'}
                    description={search || status ? 'Try another status or search.' : 'Create one to ask factories for prices.'}
                  />
                ) : (
                  rows.map((request) => (
                    <tr key={request._id}>
                      <Td>
                        <Link to={`/price-requests/${request._id}`} className="font-medium text-heading hover:text-accent">
                          {request.number}
                        </Link>
                        <p className="text-sm text-secondary-text">{request.title}</p>
                      </Td>
                      <Td className="tabular-nums">{request.lineCount}</Td>
                      <Td className="text-sm text-secondary-text">
                        {request.suppliers.length ? request.suppliers.map((s) => s.name).join(', ') : <span className="text-muted-text">None yet</span>}
                      </Td>
                      <Td className="text-sm text-secondary-text">{request.deadline ? dateFormat.format(new Date(request.deadline)) : '—'}</Td>
                      <Td><Badge tone={PRICE_REQUEST_STATUS[request.status].tone}>{PRICE_REQUEST_STATUS[request.status].label}</Badge></Td>
                      <Td align="right">
                        <div className="inline-flex gap-1">
                          <IconButton icon="eye" variant="ghost" size="sm" label={`Open ${request.number}`} onClick={() => navigate(`/price-requests/${request._id}`)} />
                          <EditOnly>
                            <IconButton icon="trash" variant="ghost" size="sm" label={`Delete ${request.number}`} onClick={() => void remove(request)} />
                          </EditOnly>
                        </div>
                      </Td>
                    </tr>
                  ))
                )}
              </tbody>
            </Table>
          </TableContainer>
        )}
      </Card>

      {total > PAGE_SIZE && (
        <Pagination page={page} total={total} limit={PAGE_SIZE} onPageChange={setPage} itemLabel="requests" />
      )}
    </div>
  );
}
