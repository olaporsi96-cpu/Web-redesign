'use client';

import { useEffect, useState } from 'react';
import { PageHeading, RetryState, Toast } from '../../_components/admin-ui';
import { courseCategories } from '../../_components/course-form';
import { loadCatalogueSettings, saveCatalogueSettingsAction } from '../catalogue-actions';
import { loadStandardizedExamPrices, saveStandardizedExamPrices } from './exam-pricing-actions';
import { useAdmin } from '../../admin-provider';

const emptyCategories = courseCategories.map((category) => ({
  category, codePrefix: '', codeStart: '', codeEnd: '',
}));

export default function SettingsPage() {
  const [settings, setSettings] = useState(emptyCategories);
  const [payments, setPayments] = useState({ bankName: '', accountName: '', accountNumber: '', accountType: '' });
  const [examPrices, setExamPrices] = useState({ internal: '50000', external: '65000', kwaraBece: '20000' });
  const [examSaving, setExamSaving] = useState(false);
  const [examLoadError, setExamLoadError] = useState('');
  const { adminProfile } = useAdmin();
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState('');

  async function refresh() {
    setLoading(true);
    setLoadError('');
    try {
      const result = await loadCatalogueSettings();
      if (!result.ok) throw new Error(result.error);
      if (adminProfile.role === 'main_admin') {
        const examResult = await loadStandardizedExamPrices();
        if (!examResult.ok) setExamLoadError(examResult.error);
        else {
          setExamLoadError('');
          setExamPrices({
            internal: String(examResult.data.waec_neco_internal_price),
            external: String(examResult.data.waec_neco_external_price),
            kwaraBece: String(examResult.data.kwara_bece_price),
          });
        }
      }
      setSettings(emptyCategories.map((item) => {
        const saved = result.data.categories.find((entry) => entry.category === item.category);
        return saved ? {
          category: item.category,
          codePrefix: saved.code_prefix || '',
          codeStart: saved.code_start ?? '',
          codeEnd: saved.code_end ?? '',
        } : item;
      }));
      setPayments({
        bankName: result.data.payments?.bank_name || '',
        accountName: result.data.payments?.account_name || '',
        accountNumber: result.data.payments?.account_number || '',
        accountType: result.data.payments?.account_type || '',
      });
    } catch (loadFailure) {
      setLoadError(loadFailure instanceof Error ? loadFailure.message : 'Unable to load catalogue settings.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { refresh(); }, []);


  async function submitExamPrices(event) {
    event.preventDefault();
    setError('');
    const values = [examPrices.internal, examPrices.external, examPrices.kwaraBece];
    if (values.some((value) => value.trim() === '' || !Number.isSafeInteger(Number(value)) || Number(value) < 0)) {
      setError('Enter a valid whole-number price in Naira for each examination.');
      return;
    }
    setExamSaving(true);
    const result = await saveStandardizedExamPrices({
      internal: Number(examPrices.internal),
      external: Number(examPrices.external),
      kwaraBece: Number(examPrices.kwaraBece),
    });
    setExamSaving(false);
    if (!result.ok) setError(result.error);
    else setToast('Standardized examination fees saved.');
  }

  function updateCategory(category, field, value) {
    setSettings((current) => current.map((item) => item.category === category ? { ...item, [field]: value } : item));
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    setSaving(true);
    const categorySettings = settings.map((item) => ({
      category: item.category,
      codePrefix: item.codePrefix.trim(),
      codeStart: item.codeStart === '' ? null : Number(item.codeStart),
      codeEnd: item.codeEnd === '' ? null : Number(item.codeEnd),
    }));
    const bankIsEmpty = Object.values(payments).every((value) => !value.trim());
    const bankIsComplete = Object.values(payments).every((value) => value.trim());
    if (!bankIsEmpty && !bankIsComplete) {
      setError('Enter the bank name, account name, account number, and account type, or leave all four blank to hide bank details.');
      setSaving(false);
      return;
    }
    const result = await saveCatalogueSettingsAction(categorySettings, {
      bankName: bankIsEmpty ? '' : payments.bankName.trim(),
      accountName: bankIsEmpty ? '' : payments.accountName.trim(),
      accountNumber: bankIsEmpty ? '' : payments.accountNumber.trim(),
      accountType: bankIsEmpty ? '' : payments.accountType.trim(),
    });
    setSaving(false);
    if (!result.ok) setError(result.error);
    else setToast('Catalogue and bank-transfer settings saved.');
  }

  return (
    <>
      <PageHeading title="Catalogue settings" description="Configure lesson-code ranges and manual bank-transfer details." />
      {error && <p className="field-error" role="alert">{error}</p>}
      {loading ? (
        <div className="admin-panel admin-empty-inline" role="status">Loading catalogue settings…</div>
      ) : loadError ? (
        <RetryState message={loadError} onRetry={refresh} loading={loading} />
      ) : (
        <section className="admin-panel catalogue-settings-panel">
          <form className="admin-form" onSubmit={submit}>
          {settings.map((item) => (
            <fieldset className="catalogue-setting-card" key={item.category}>
              <legend>{item.category}</legend>
              <label>Optional lesson-code prefix
                <input maxLength={20} value={item.codePrefix} onChange={(event) => updateCategory(item.category, 'codePrefix', event.target.value)} />
              </label>
              <div className="settings-range-grid">
                <label>Starting number
                  <input type="number" min="1" step="1" value={item.codeStart} onChange={(event) => updateCategory(item.category, 'codeStart', event.target.value)} />
                </label>
                <label>Ending number
                  <input type="number" min="1" step="1" value={item.codeEnd} onChange={(event) => updateCategory(item.category, 'codeEnd', event.target.value)} />
                </label>
              </div>
              <p className="field-hint">New lesson codes use the configured prefix and next available number. Set a start and end number to enable automatic assignment.</p>
            </fieldset>
          ))}
          <fieldset className="catalogue-setting-card">
            <legend>Bank transfer details</legend>
            <p className="field-hint">Bank details are hidden from learners until all four fields are saved.</p>
            <label>Bank name<input maxLength={100} value={payments.bankName} onChange={(event) => setPayments({ ...payments, bankName: event.target.value })} /></label>
            <label>Account name<input maxLength={100} value={payments.accountName} onChange={(event) => setPayments({ ...payments, accountName: event.target.value })} /></label>
            <label>Account number<input maxLength={40} value={payments.accountNumber} onChange={(event) => setPayments({ ...payments, accountNumber: event.target.value })} /></label>
            <label>Account type<input maxLength={40} value={payments.accountType} onChange={(event) => setPayments({ ...payments, accountType: event.target.value })} placeholder="e.g. Savings or Current" /></label>
          </fieldset>
          <div className="dialog-actions">
            <button type="submit" className="admin-button button-primary" disabled={saving}>{saving ? 'Saving…' : 'Save settings'}</button>
          </div>
          </form>
        </section>
      )}

        {adminProfile.role === 'main_admin' && <section className="admin-panel catalogue-settings-panel">
          <form className="admin-form" onSubmit={submitExamPrices}>
            <fieldset className="catalogue-setting-card">
              <legend>Standardized examination fees</legend>
              <p className="field-hint">These prices are saved in Supabase and displayed on the Admissions page. Only the enabled Main Admin can change them.</p>
              {examLoadError && <p className="field-error" role="alert">{examLoadError} Refresh this page before editing; saved values have not been loaded.</p>}
              <label>WAEC/NECO internal candidate registration fee (₦)
                <input type="number" min="0" step="1" inputMode="numeric" required value={examPrices.internal} onChange={(event) => setExamPrices({ ...examPrices, internal: event.target.value })} />
              </label>
              <label>WAEC/NECO external candidate registration fee (₦)
                <input type="number" min="0" step="1" inputMode="numeric" required value={examPrices.external} onChange={(event) => setExamPrices({ ...examPrices, external: event.target.value })} />
              </label>
              <label>Kwara State Basic Education Certificate Examination (BECE) fee (₦)
                <input type="number" min="0" step="1" inputMode="numeric" required value={examPrices.kwaraBece} onChange={(event) => setExamPrices({ ...examPrices, kwaraBece: event.target.value })} />
              </label>
              <div className="dialog-actions">
                <button type="submit" className="admin-button button-primary" disabled={examSaving || Boolean(examLoadError)}>{examSaving ? 'Saving fees…' : 'Save examination fees'}</button>
              </div>
            </fieldset>
          </form>
        </section>}

      <Toast message={toast} onDismiss={() => setToast('')} />
    </>
  );
}
