'use client';

import { Dialog, DialogBackdrop, DialogPanel, DialogTitle, Tab, TabGroup, TabList, TabPanel, TabPanels } from '@headlessui/react';
import type { DesignTemplate } from '@/types';

function templatePreview(template: DesignTemplate): string | undefined {
  const file = template.designFiles?.find((item) => item.kind === 'png' || item.kind === 'svg');
  return file?.url || template.previewImage;
}

export function TemplateModal({
  open,
  onClose,
  templates,
  selectedId,
  title,
  allLabel,
  closeLabel,
  onSelect,
}: {
  open: boolean;
  onClose: () => void;
  templates: DesignTemplate[];
  selectedId?: string;
  title: string;
  allLabel: string;
  closeLabel: string;
  onSelect: (template: DesignTemplate) => void;
}) {
  const categories = Array.from(
    new Set(
      templates
        .map((item) => item.category?.trim())
        .filter((item): item is string => Boolean(item)),
    ),
  );
  const tabs = [allLabel, ...categories];

  const inTab = (tab: string, template: DesignTemplate) => {
    if (tab === allLabel) return true;
    return (template.category?.trim() || '') === tab;
  };

  return (
    <Dialog open={open} onClose={onClose} className="relative z-[80]">
      <DialogBackdrop className="fixed inset-0 bg-ink/40" />
      <div className="fixed inset-0 overflow-y-auto p-4">
        <div className="flex min-h-full items-center justify-center">
          <DialogPanel className="w-full max-w-4xl rounded-2xl bg-canvas p-5 shadow-xl sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <DialogTitle className="font-display text-2xl font-semibold">{title}</DialogTitle>
              <button
                type="button"
                onClick={onClose}
                className="text-xs uppercase tracking-[0.16em] text-ink-muted"
              >
                {closeLabel}
              </button>
            </div>

            {templates.length === 0 ? (
              <p className="mt-8 text-sm text-ink-muted">—</p>
            ) : (
              <TabGroup className="mt-6">
                <TabList className="flex flex-wrap gap-1 border-b border-line">
                  {tabs.map((tab) => (
                    <Tab
                      key={tab}
                      className="px-3 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted outline-none data-selected:border-b-2 data-selected:border-ink data-selected:text-ink"
                    >
                      {tab}
                    </Tab>
                  ))}
                </TabList>
                <TabPanels className="mt-6">
                  {tabs.map((tab) => {
                    const items = templates.filter((template) => inTab(tab, template));
                    return (
                      <TabPanel key={tab} className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                        {items.length === 0 ? (
                          <p className="col-span-full text-sm text-ink-muted">—</p>
                        ) : (
                          items.map((template) => {
                            const src = templatePreview(template);
                            const active = selectedId === template._id;
                            return (
                              <button
                                key={template._id}
                                type="button"
                                onClick={() => onSelect(template)}
                                className={`overflow-hidden border text-left ${
                                  active ? 'border-ink' : 'border-line'
                                }`}
                              >
                                {src ? (
                                  <img src={src} alt="" className="aspect-square w-full object-cover" />
                                ) : (
                                  <div className="flex aspect-square items-center justify-center bg-sand px-2 text-center text-[11px]">
                                    {template.name}
                                  </div>
                                )}
                                <span className="block truncate px-2 py-2 text-xs">{template.name}</span>
                              </button>
                            );
                          })
                        )}
                      </TabPanel>
                    );
                  })}
                </TabPanels>
              </TabGroup>
            )}
          </DialogPanel>
        </div>
      </div>
    </Dialog>
  );
}

export { templatePreview };
