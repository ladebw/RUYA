'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Search, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';

import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input, Select } from '@/components/ui/input';
import { useT } from '@/features/i18n/i18n-provider';

const TIERS = ['', 'FREE', 'PLUS'] as const;
const STATUSES = ['', 'ACTIVE', 'SUSPENDED', 'DELETED'] as const;
const ROLES = ['', 'USER', 'ADMIN'] as const;

/**
 * Search and filter form for the user table. Pushes the selection into the
 * query string so the result is shareable and survives a refresh.
 */
export function UserFilters({
  search,
  tier,
  status,
  role,
}: {
  search: string;
  tier: string;
  status: string;
  role: string;
}) {
  const t = useT();
  const router = useRouter();
  const params = useSearchParams();

  const [searchValue, setSearchValue] = useState(search);
  const [tierValue, setTierValue] = useState(tier);
  const [statusValue, setStatusValue] = useState(status);
  const [roleValue, setRoleValue] = useState(role);

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const next = new URLSearchParams(params.toString());

    const setOrDelete = (key: string, value: string) => {
      if (value.length > 0) next.set(key, value);
      else next.delete(key);
    };

    // Any filter change always returns to the first page.
    next.delete('page');
    setOrDelete('search', searchValue.trim());
    setOrDelete('tier', tierValue);
    setOrDelete('status', statusValue);
    setOrDelete('role', roleValue);

    const query = next.toString();
    router.push(query.length > 0 ? `/admin/users?${query}` : '/admin/users');
  }

  function reset() {
    setSearchValue('');
    setTierValue('');
    setStatusValue('');
    setRoleValue('');
    router.push('/admin/users');
  }

  return (
    <form
      onSubmit={apply}
      className="grid gap-3 rounded-ruya-lg border border-border bg-surface p-4 shadow-ruya-sm sm:grid-cols-2 xl:grid-cols-5"
    >
      <Field label={t('common.search')} className="sm:col-span-2 xl:col-span-1">
        <div className="flex items-center gap-2">
          <Input
            name="search"
            value={searchValue}
            onChange={(event) => setSearchValue(event.target.value)}
            placeholder={t('common.searchPlaceholder')}
            autoComplete="off"
          />
          <span className="flex size-11 shrink-0 items-center justify-center rounded-ruya border border-border bg-surface-sunken text-subtle">
            <Search className="size-4" aria-hidden="true" />
          </span>
        </div>
      </Field>

      <Field label={t('admin.subscriptions')}>
        <Select name="tier" value={tierValue} onChange={(event) => setTierValue(event.target.value)}>
          {TIERS.map((value) => (
            <option key={value || 'all'} value={value}>
              {value.length === 0 ? t('common.all') : value}
            </option>
          ))}
        </Select>
      </Field>

      <Field label={t('settings.maintenance')}>
        <Select
          name="status"
          value={statusValue}
          onChange={(event) => setStatusValue(event.target.value)}
        >
          {STATUSES.map((value) => (
            <option key={value || 'all'} value={value}>
              {value.length === 0 ? t('common.all') : value}
            </option>
          ))}
        </Select>
      </Field>

      <Field label={t('settings.account')}>
        <Select name="role" value={roleValue} onChange={(event) => setRoleValue(event.target.value)}>
          {ROLES.map((value) => (
            <option key={value || 'all'} value={value}>
              {value.length === 0 ? t('common.all') : value}
            </option>
          ))}
        </Select>
      </Field>

      <div className="flex items-end gap-2">
        <Button type="submit" className="flex-1">
          {t('common.search')}
        </Button>
        <Button type="button" variant="ghost" size="icon" onClick={reset} aria-label={t('common.close')}>
          <X className="size-4" aria-hidden="true" />
        </Button>
      </div>
    </form>
  );
}
