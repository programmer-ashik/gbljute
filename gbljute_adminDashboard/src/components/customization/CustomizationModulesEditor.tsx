import { Link } from 'react-router-dom';
import { useGetAppSettingsQuery } from '@/services/api';
import { FormInput } from '@/components/forms/FormInput';
import { Alert } from '@/components/ui';
import { ChoiceListEditor } from './ChoiceListEditor';
import { MODULES, PARTS, PRESETS, activeModules, modulesErrors, type ModulesFormValue } from './modulesForm';
import type { CustomizationModule } from '@/types';

interface CustomizationModulesEditorProps {
  value: ModulesFormValue;
  onChange: (value: ModulesFormValue) => void;
  /** The product's "Customizable" switch. */
  enabled: boolean;
  /** Show errors (after a save attempt). */
  showErrors: boolean;
}

/** Which customization modules buyers get on this product, and the choices and price rules for each. */
export function CustomizationModulesEditor({ value, onChange, enabled, showErrors }: CustomizationModulesEditorProps) {
  const { data: settingsData } = useGetAppSettingsQuery();
  const printOptions = settingsData?.data.printOptions ?? [];
  const on = new Set(activeModules(value));
  const errors = showErrors && enabled ? modulesErrors(value) : [];
  const set = (patch: Partial<ModulesFormValue>) => onChange({ ...value, ...patch });

  const toggleModule = (key: CustomizationModule, checked: boolean) => {
    // Changing a module of a preset turns it into a hand-picked list that starts from the preset.
    const current = activeModules(value);
    const modules = checked ? [...current, key] : current.filter((item) => item !== key);
    set({ preset: 'custom', modules });
  };

  return (
    <section className="surface-card space-y-6 p-6" aria-labelledby="modules-heading">
      <div className="border-b border-border-default pb-3">
        <h2 id="modules-heading" className="text-base font-semibold text-heading">Buyer customization</h2>
        <p className="mt-1 text-sm text-secondary-text">
          What buyers may change on this product when they add it to a quotation. Every request is reviewed by your team.
        </p>
      </div>

      {!enabled ? (
        <p className="rounded-lg bg-surface-foreground px-4 py-3 text-sm text-secondary-text">
          Customization is off for this product. Tick <strong className="font-medium text-heading">Customizable</strong> in the section above to set it up.
        </p>
      ) : (
        <>
          {errors.length > 0 && (
            <Alert tone="danger" title="Check the customization settings">
              <ul className="list-disc pl-5">
                {errors.map((error) => <li key={error}>{error}</li>)}
              </ul>
            </Alert>
          )}

          <fieldset className="space-y-3">
            <legend className="text-sm font-semibold text-heading">Start from</legend>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {PRESETS.map((preset) => {
                const checked = value.preset === preset.key;
                return (
                  <label
                    key={preset.key}
                    className={`flex cursor-pointer gap-3 rounded-lg border p-3 text-sm transition ${
                      checked ? 'border-accent bg-accent-muted/40 ring-1 ring-accent' : 'border-border-default hover:border-border-strong'
                    }`}
                  >
                    <input
                      type="radio"
                      name="customization-preset"
                      className="mt-0.5 h-4 w-4"
                      checked={checked}
                      onChange={() =>
                        set(preset.key === 'custom' ? { preset: 'custom', modules: activeModules(value) } : { preset: preset.key })
                      }
                    />
                    <span>
                      <span className="block font-medium text-heading">{preset.label}</span>
                      <span className="block text-xs text-secondary-text">{preset.description}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <fieldset className="space-y-3">
            <legend className="text-sm font-semibold text-heading">Modules open to buyers</legend>
            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {MODULES.map((module) => (
                <label key={module.key} className="flex cursor-pointer gap-3 rounded-lg border border-border-default px-3 py-2.5 text-sm hover:border-border-strong">
                  <input
                    type="checkbox"
                    className="mt-0.5 h-4 w-4"
                    checked={on.has(module.key)}
                    onChange={(event) => toggleModule(module.key, event.target.checked)}
                  />
                  <span>
                    <span className="block font-medium text-heading">{module.label}</span>
                    <span className="block text-xs text-secondary-text">{module.description}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="space-y-6">
            {on.has('size') && (
              <ModulePanel title="Size" hint="Buyers enter length, width and height in cm. Leave a limit empty for no limit.">
                <div className="grid max-w-md gap-3 sm:grid-cols-2">
                  <NumberField id="size-min" label="Smallest (cm)" value={value.sizeMin} onChange={(sizeMin) => set({ sizeMin })} />
                  <NumberField id="size-max" label="Largest (cm)" value={value.sizeMax} onChange={(sizeMax) => set({ sizeMax })} />
                </div>
              </ModulePanel>
            )}

            {on.has('colour') && (
              <ModulePanel title="Colours" hint="Buyers pick one of these, or describe their own colour (for example a Pantone code).">
                <ChoiceListEditor rows={value.colours} onChange={(colours) => set({ colours })} noun="colour" withHex showErrors={showErrors} />
              </ModulePanel>
            )}

            {on.has('material') && (
              <ModulePanel title="Materials and finishes" hint="Buyers pick one of these, or describe their own.">
                <ChoiceListEditor rows={value.materials} onChange={(materials) => set({ materials })} noun="material" showErrors={showErrors} />
              </ModulePanel>
            )}

            {on.has('parts') && (
              <ModulePanel title="Parts" hint="Add the choices you offer for each part. A part without choices is not shown to buyers.">
                <div className="space-y-5">
                  {PARTS.map((part) => (
                    <div key={part.key} className="space-y-2">
                      <h4 className="text-sm font-medium text-heading">{part.label.en}</h4>
                      <ChoiceListEditor
                        rows={value.parts[part.key]}
                        onChange={(rows) => set({ parts: { ...value.parts, [part.key]: rows } })}
                        noun={`${part.label.en.toLowerCase()} choice`}
                        showErrors={showErrors}
                      />
                    </div>
                  ))}
                </div>
              </ModulePanel>
            )}

            {on.has('print') && (
              <ModulePanel
                title="Print and finish methods"
                hint={
                  <>
                    Tick the methods this product allows; none ticked means every method in the{' '}
                    <Link to="/print-options" className="font-medium text-accent underline-offset-2 hover:underline">shared list</Link>.
                    Print sides and the branded surcharge are set in the section above.
                  </>
                }
              >
                {printOptions.length === 0 ? (
                  <p className="text-sm text-muted-text">The shared list is empty. Buyers can still describe a method under “Other”.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {printOptions.map((option) => {
                      const checked = value.printOptionKeys.includes(option.key);
                      return (
                        <label
                          key={option.key}
                          className={`flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-sm ${
                            checked ? 'border-accent bg-accent-muted/40' : 'border-border-default'
                          } ${option.active ? '' : 'opacity-60'}`}
                        >
                          <input
                            type="checkbox"
                            className="h-4 w-4"
                            checked={checked}
                            onChange={(event) =>
                              set({
                                printOptionKeys: event.target.checked
                                  ? [...value.printOptionKeys, option.key]
                                  : value.printOptionKeys.filter((key) => key !== option.key),
                              })
                            }
                          />
                          {option.label.en}
                          {!option.active && <span className="text-xs text-muted-text">(switched off)</span>}
                        </label>
                      );
                    })}
                  </div>
                )}
              </ModulePanel>
            )}

            {on.has('template') && (
              <ModulePanel
                title="Templates"
                hint={
                  <>
                    Buyers start from the template linked to this product under{' '}
                    <Link to="/templates" className="font-medium text-accent underline-offset-2 hover:underline">Design templates</Link>.
                  </>
                }
              />
            )}

            {(on.has('attachment') || on.has('requirement') || on.has('proposal')) && (
              <ModulePanel
                title="Files, notes and target price"
                hint="These need no setup. Attachments are limited to 5 files per line, uploaded through the website."
              />
            )}
          </div>

          <div className="rounded-lg border border-border-default p-4">
            <label className="flex cursor-pointer gap-3 text-sm">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4"
                checked={value.estimateEnabled}
                onChange={(event) => set({ estimateEnabled: event.target.checked })}
              />
              <span>
                <span className="block font-medium text-heading">Show buyers a system estimate</span>
                <span className="mt-0.5 block text-secondary-text">
                  Adds the extra prices above to the product price, labelled as an estimate. A line still shows
                  “Price on request” when a chosen option has no extra price, or the buyer uses their own size, own
                  files, free text or “Other”. Off: every customized line is priced on request.
                </span>
              </span>
            </label>
          </div>
        </>
      )}
    </section>
  );
}

function ModulePanel({ title, hint, children }: { title: string; hint?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="space-y-3 border-t border-border-default pt-5">
      <div>
        <h3 className="text-sm font-semibold text-heading">{title}</h3>
        {hint && <p className="mt-0.5 text-sm text-secondary-text">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

function NumberField({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (value: string) => void }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-xs font-medium text-secondary-text">{label}</label>
      <FormInput id={id} type="number" inputMode="decimal" min="0" max="1000" step="0.1" value={value} onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}
