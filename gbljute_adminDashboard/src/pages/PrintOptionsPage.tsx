import { useEffect, useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import { useGetAppSettingsQuery, useUpdatePrintOptionsMutation } from '@/services/api';
import { Alert, Button, Card, CardBody, CardFooter, CardHeader, PageHeader, SkeletonText } from '@/components/ui';
import { EditOnly, useReadOnly } from '@/components/auth/ReadOnly';
import { ChoiceListEditor } from '@/components/customization/ChoiceListEditor';
import { priceValue, rowError, toChoiceRow, withKeys, type ChoiceRow } from '@/components/customization/choiceRows';
import type { PrintOption } from '@/types';
import { getErrorMessage } from '@/utils';

const snapshot = (rows: ChoiceRow[]) =>
  JSON.stringify(rows.map(({ key, label, price, active }) => ({ key, label, price: price.trim(), active })));

/** Shared list of print and finish methods buyers can choose on customizable products. */
export function PrintOptionsPage() {
  const readOnly = useReadOnly();
  const { data, isLoading, isError, refetch } = useGetAppSettingsQuery();
  const [save, { isLoading: saving }] = useUpdatePrintOptionsMutation();
  const [rows, setRows] = useState<ChoiceRow[]>([]);
  const [savedRows, setSavedRows] = useState<ChoiceRow[]>([]);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!data?.data) return;
    const next = (data.data.printOptions ?? []).map(toChoiceRow);
    setRows(next);
    setSavedRows(next);
  }, [data]);

  const invalid = useMemo(() => rows.some((row) => rowError(row, false)), [rows]);
  const dirty = snapshot(rows) !== snapshot(savedRows);
  const offered = rows.filter((row) => row.active).length;

  const onSave = async () => {
    setSubmitted(true);
    if (invalid) return;
    const keyed = withKeys(rows);
    const printOptions: PrintOption[] = keyed.map((row) => ({
      key: row.key,
      label: { ...row.label, en: row.label.en.trim() },
      extraPrice: priceValue(row.price),
      active: row.active,
    }));
    try {
      await save({ printOptions }).unwrap();
      setRows(keyed);
      setSavedRows(keyed);
      setSubmitted(false);
      toast.success('Print and finish options saved');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not save the options'));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Print & finish options"
        description="Methods buyers can choose when they customize a product. Each product can limit the list further."
        breadcrumbs={[{ label: 'Catalogue' }, { label: 'Print & finish options' }]}
      />

      {isError && (
        <Alert
          tone="danger"
          title="Could not load the options"
          action={<Button size="sm" variant="secondary" onClick={() => refetch()}>Try again</Button>}
        >
          Saving is turned off until they load, so nothing is overwritten.
        </Alert>
      )}

      <Card className="max-w-4xl">
        <CardHeader
          headingLevel={2}
          title="Methods"
          description={isLoading ? 'Loading…' : `${offered} of ${rows.length} offered to buyers`}
        />
        <CardBody className="space-y-4">
          <ul className="space-y-1 text-sm text-secondary-text">
            <li>Buyers can always pick <strong className="font-medium text-heading">Other</strong> and describe a method in their own words.</li>
            <li>
              Leave the extra price empty when the team prices it per order: those quote lines show “Price on request”.
              Enter 0 when the method costs nothing extra.
            </li>
            <li>Switching a method off hides it from new requests; quotations that already use it keep it.</li>
          </ul>
          {isLoading ? (
            <SkeletonText lines={6} />
          ) : (
            <ChoiceListEditor
              rows={rows}
              onChange={setRows}
              noun="method"
              withActive
              disabled={readOnly || !data?.data}
              showErrors={submitted}
              emptyText="No methods yet. Buyers can still describe their own under “Other”."
            />
          )}
        </CardBody>
        <CardFooter>
          <span className={`mr-auto text-sm ${submitted && invalid ? 'text-error' : 'text-secondary-text'}`} aria-live="polite">
            {submitted && invalid ? 'Fix the highlighted methods' : dirty ? 'Unsaved changes' : data?.data ? 'All changes saved' : ''}
          </span>
          <EditOnly>
            {dirty && (
              <Button variant="ghost" size="sm" disabled={saving} onClick={() => {
                setRows(savedRows);
                setSubmitted(false);
              }}>
                Discard
              </Button>
            )}
            <Button size="sm" disabled={!data?.data || saving || !dirty} loading={saving} loadingText="Saving…" onClick={() => void onSave()}>
              Save options
            </Button>
          </EditOnly>
        </CardFooter>
      </Card>
    </div>
  );
}
