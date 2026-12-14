/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program. If not, see <https://www.gnu.org/licenses/>.

For commercial licensing, please contact support@quantumnous.com
*/
import { Link } from '@tanstack/react-router'
import { ListOrdered, Route, ShieldCheck } from 'lucide-react'
import { useId, useMemo } from 'react'
import { useWatch, type UseFormReturn } from 'react-hook-form'
import { useTranslation } from 'react-i18next'

import {
  SideDrawerSection,
  SideDrawerSectionHeader,
  sideDrawerSwitchItemClassName,
} from '@/components/drawer-layout'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Switch } from '@/components/ui/switch'
import { RelatedPolicyLink } from '@/features/system-settings/request-policies/related-policy-link'
import { toIntlLocale } from '@/i18n/languages'
import { formatNumber } from '@/lib/format'
import { ROLE } from '@/lib/roles'
import { useAuthStore } from '@/stores/auth-store'

import type { ApiKeyFormValues } from '../lib'
import {
  ApiKeyGroupCombobox,
  type ApiKeyGroupOption,
} from './api-key-group-combobox'
import { AutoGroupOrderEditor } from './auto-group-order-editor'

type ApiKeyRoutingSectionProps = {
  form: UseFormReturn<ApiKeyFormValues & { targetId?: number }>
  /** Every group the user may select, including auto when it is offered. */
  groups: ApiKeyGroupOption[]
  globalAutoGroupOptions: ApiKeyGroupOption[]
  maxAutoGroups: number
}

export function ApiKeyRoutingSection(props: ApiKeyRoutingSectionProps) {
  const { t, i18n } = useTranslation()
  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)
  const strategyId = useId()
  const isRoot = useAuthStore(
    (state) => state.auth.user?.role === ROLE.SUPER_ADMIN
  )
  const [selectedGroup, retries, autoGroupsMode] = useWatch({
    control: props.form.control,
    name: ['group', 'success_priority_retries', 'auto_groups_mode'],
  })
  const fixedGroups = useMemo(
    () => props.groups.filter((group) => group.value !== 'auto'),
    [props.groups]
  )
  const autoOffered = fixedGroups.length !== props.groups.length
  const smartRouting = autoOffered && selectedGroup === 'auto'
  const successPriority = retries > 0
  const savedGroup = props.form.formState.defaultValues?.group

  const strategies = [
    {
      value: 'order',
      icon: ListOrdered,
      title: t('Group order'),
      hint: t('Always start from the first group in the configured order.'),
    },
    {
      value: 'success',
      icon: ShieldCheck,
      title: t('Success priority'),
      hint: t(
        'On retryable errors such as upstream 429, try another group for the same model first. Skip failed channels. The selected group’s rates apply.'
      ),
    },
  ]

  const handleSmartRoutingChange = (enabled: boolean) => {
    if (enabled) {
      props.form.setValue('group', 'auto', { shouldDirty: true })
      props.form.setValue('cross_group_retry', true, { shouldDirty: true })
      return
    }
    let fixedGroup =
      fixedGroups.find((group) => group.value === 'default') ?? fixedGroups[0]
    if (savedGroup && savedGroup !== 'auto') {
      fixedGroup =
        fixedGroups.find((group) => group.value === savedGroup) ?? fixedGroup
    }
    props.form.setValue('group', fixedGroup?.value ?? '', {
      shouldDirty: true,
    })
    props.form.setValue('cross_group_retry', false, { shouldDirty: true })
    props.form.setValue('success_priority_retries', 0, { shouldDirty: true })
  }

  return (
    <SideDrawerSection>
      <SideDrawerSectionHeader
        title={t('Groups & routing')}
        description={t('Decide which channels requests use')}
        icon={<Route className='size-4' />}
        iconTone='primary'
      />

      {autoOffered && (
        <FormField
          control={props.form.control}
          name='group'
          render={() => (
            <FormItem className={sideDrawerSwitchItemClassName()}>
              <div className='flex flex-col gap-0.5'>
                <FormLabel className='text-sm'>{t('Smart routing')}</FormLabel>
                <FormDescription className='text-xs'>
                  {t(
                    'Route across your available groups automatically instead of one fixed group.'
                  )}
                </FormDescription>
              </div>
              <FormControl>
                <Switch
                  checked={smartRouting}
                  onCheckedChange={handleSmartRoutingChange}
                />
              </FormControl>
            </FormItem>
          )}
        />
      )}

      {smartRouting && (
        <FormField
          control={props.form.control}
          name='success_priority_retries'
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('Routing Strategy')}</FormLabel>
              <FormControl>
                <RadioGroup
                  aria-label={t('Routing Strategy')}
                  className='grid gap-3 sm:grid-cols-2'
                  value={successPriority ? 'success' : 'order'}
                  onValueChange={(value) =>
                    field.onChange(value === 'success' ? 1 : 0)
                  }
                >
                  {strategies.map((item) => (
                    <FieldLabel
                      key={item.value}
                      htmlFor={`${strategyId}-${item.value}`}
                    >
                      <Field orientation='horizontal' className='items-start'>
                        <div className='min-w-0 flex-1 space-y-1'>
                          <span className='flex items-center gap-1.5 text-sm font-medium'>
                            <item.icon
                              aria-hidden='true'
                              className='text-muted-foreground size-4'
                            />
                            {item.title}
                          </span>
                          <FieldDescription className='text-xs'>
                            {item.hint}
                          </FieldDescription>
                        </div>
                        <RadioGroupItem
                          id={`${strategyId}-${item.value}`}
                          value={item.value}
                        />
                      </Field>
                    </FieldLabel>
                  ))}
                </RadioGroup>
              </FormControl>
              {successPriority && (
                <div className='flex flex-wrap items-center gap-4'>
                  <span className='text-sm'>{t('Maximum retries')}</span>
                  <RadioGroup
                    aria-label={t('Maximum retries')}
                    className='flex w-auto gap-5'
                    value={field.value}
                    onValueChange={field.onChange}
                  >
                    {[1, 2, 3].map((count) => (
                      <Label key={count} className='cursor-pointer'>
                        <RadioGroupItem value={count} />
                        {formatNumber(count, locale)}
                      </Label>
                    ))}
                  </RadioGroup>
                </div>
              )}
              <FormMessage />
            </FormItem>
          )}
        />
      )}

      {smartRouting && !successPriority && (
        <FormField
          control={props.form.control}
          name='cross_group_retry'
          render={({ field }) => (
            <FormItem className={sideDrawerSwitchItemClassName()}>
              <div className='flex flex-col gap-0.5'>
                <FormLabel className='text-sm'>
                  {t('Cross-group retry')}
                </FormLabel>
                <FormDescription className='line-clamp-2 text-xs sm:line-clamp-none'>
                  {t(
                    'When enabled, if channels in the current group fail, it will try channels in the next group in order.'
                  )}
                  <RelatedPolicyLink section='routing' />
                </FormDescription>
              </div>
              <FormControl>
                <Switch
                  checked={!!field.value}
                  onCheckedChange={field.onChange}
                />
              </FormControl>
            </FormItem>
          )}
        />
      )}

      {smartRouting && (
        <FormField
          control={props.form.control}
          name='auto_groups'
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('Auto group order')}</FormLabel>
              <FormDescription>
                {t('Choose and order the groups this API key will try.')}
              </FormDescription>
              <FormControl>
                <AutoGroupOrderEditor
                  value={field.value}
                  mode={autoGroupsMode}
                  options={props.groups}
                  globalOptions={props.globalAutoGroupOptions}
                  maxCount={props.maxAutoGroups}
                  onChange={(value) => {
                    props.form.setValue('auto_groups_mode', value.mode, {
                      shouldDirty: true,
                      shouldValidate: false,
                    })
                    props.form.setValue(
                      'auto_groups',
                      value.groups.slice(0, props.maxAutoGroups),
                      {
                        shouldDirty: true,
                        shouldValidate: true,
                      }
                    )
                  }}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      )}

      {!smartRouting && (
        <FormField
          control={props.form.control}
          name='group'
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('Group')}</FormLabel>
              <FormControl>
                <ApiKeyGroupCombobox
                  options={fixedGroups}
                  value={field.value}
                  onValueChange={field.onChange}
                  placeholder={t('Select a group')}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      )}

      {!autoOffered && fixedGroups.length > 0 && isRoot && (
        <p className='text-muted-foreground text-xs'>
          {t(
            'To offer smart routing, add a user-selectable group named auto and set the Auto group order.'
          )}
          <Link
            className='text-primary ml-1 underline underline-offset-4'
            to='/system-settings/billing/$section'
            params={{ section: 'group-pricing' }}
          >
            {t('Group Pricing')}
          </Link>
        </p>
      )}
    </SideDrawerSection>
  )
}
