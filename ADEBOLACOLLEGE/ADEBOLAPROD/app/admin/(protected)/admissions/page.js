'use client';

import Image from 'next/image';
import { useEffect, useMemo, useState } from 'react';
import { EmptyState, PageHeading, RetryState } from '../../_components/admin-ui';
import { listAdmissionsApplications, loadAdmissionsApplicationDetails } from './actions';

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Date unavailable' : date.toLocaleString();
}

function ApplicationDetail({ application, onClose }) {
  const photoIsImage = ['image/jpeg', 'image/png'].includes(application.passport_photo_mime_type);
  const proofIsImage = ['image/jpeg', 'image/png'].includes(application.payment_proof_mime_type);

  return (
    <section className="admin-panel admissions-application-detail" aria-labelledby="admissions-detail-heading">
      <div className="panel-heading admissions-detail-heading">
        <div>
          <h2 id="admissions-detail-heading">Application details</h2>
          <p>{application.applicant_name} · {application.exam_title}</p>
        </div>
        <button type="button" className="admin-button button-secondary" onClick={onClose}>Close details</button>
      </div>

      <div className="admissions-admin-files">
        <article className="admissions-admin-file-card">
          <h3>Passport photograph</h3>
          {application.passport_photo_url && photoIsImage ? (
            <a href={application.passport_photo_url} target="_blank" rel="noreferrer" className="admissions-admin-image-link">
              <Image src={application.passport_photo_url} alt={`Passport photograph of ${application.applicant_name}`} width={220} height={260} unoptimized />
            </a>
          ) : <p className="admin-empty-inline">Passport photograph is unavailable.</p>}
          {application.passport_photo_url && <a href={application.passport_photo_url} target="_blank" rel="noreferrer">Open / download passport photograph</a>}
          <small>{application.passport_photo_name}</small>
        </article>

        <article className="admissions-admin-file-card">
          <h3>Proof of payment</h3>
          {application.payment_proof_url ? (
            <>
              {proofIsImage && (
                <a href={application.payment_proof_url} target="_blank" rel="noreferrer" className="admissions-admin-image-link">
                  <Image src={application.payment_proof_url} alt={`Payment proof submitted by ${application.applicant_name}`} width={320} height={240} unoptimized />
                </a>
              )}
              <a href={application.payment_proof_url} target="_blank" rel="noreferrer">{proofIsImage ? 'Open / download receipt' : 'View / download PDF receipt'}</a>
              <small>{application.payment_proof_name}</small>
            </>
          ) : (
            <p className="admissions-proof-missing">No payment receipt was provided. The receipt field was optional.</p>
          )}
        </article>
      </div>

      <div className="admissions-admin-summary">
        <div><span>Applicant</span><strong>{application.applicant_name}</strong></div>
        <div><span>Email</span><strong>{application.applicant_email}</strong></div>
        <div><span>Examination</span><strong>{application.exam_title}</strong></div>
        <div><span>Registration fee</span><strong>{application.registration_fee}</strong></div>
        <div><span>Submitted</span><strong>{formatDate(application.created_at)}</strong></div>
        <div><span>Application ID</span><strong><code>{application.id}</code></strong></div>
      </div>

      <div className="admissions-admin-fields">
        <h3>Candidate information</h3>
        {Array.isArray(application.application_data) && application.application_data.length ? (
          <dl className="detail-list">
            {application.application_data.map((item, index) => (
              <div key={`${item.label}-${index}`}>
                <dt>{item.label}</dt>
                <dd>{item.value || '—'}</dd>
              </div>
            ))}
          </dl>
        ) : <p className="admin-empty-inline">No form details were saved for this application.</p>}
      </div>
    </section>
  );
}

export default function AdmissionsApplicationsPage() {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [query, setQuery] = useState('');
  const [examFilter, setExamFilter] = useState('all');
  const [selectedApplication, setSelectedApplication] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');

  async function refresh() {
    setLoading(true);
    setLoadError('');
    try {
      const result = await listAdmissionsApplications();
      if (!result.ok) throw new Error(result.error);
      setApplications(result.applications || []);
    } catch (error) {
      setApplications([]);
      setLoadError(error instanceof Error ? error.message : 'Unable to load admissions applications.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { refresh(); }, []);

  const examOptions = useMemo(() => [...new Map(applications.map((item) => [item.exam_key, item.exam_title])).entries()], [applications]);
  const filteredApplications = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return applications.filter((item) => (examFilter === 'all' || item.exam_key === examFilter))
      .filter((item) => !needle || [item.applicant_name, item.applicant_email, item.exam_title, item.id]
        .some((value) => String(value || '').toLowerCase().includes(needle)));
  }, [applications, query, examFilter]);

  async function openDetails(application) {
    setSelectedApplication(null);
    setDetailError('');
    setDetailLoading(true);
    try {
      const result = await loadAdmissionsApplicationDetails(application.id);
      if (!result.ok) throw new Error(result.error);
      setSelectedApplication(result.application);
    } catch (error) {
      setDetailError(error instanceof Error ? error.message : 'Unable to load this application.');
    } finally {
      setDetailLoading(false);
    }
  }

  return (
    <>
      <PageHeading title="Admissions Applications" description="Review standardized examination applications, candidate information, passport photographs and optional payment receipts. This workspace is available to the Main Admin only." />

      <section className="admin-panel admissions-applications-panel">
        <div className="panel-heading admissions-applications-toolbar">
          <div>
            <h2>Submitted applications <span className="record-count">{loading ? 'Loading…' : applications.length}</span></h2>
            <p>Showing the latest 300 submissions. Receipt uploads are optional.</p>
          </div>
          <button type="button" className="admin-button button-secondary" onClick={refresh} disabled={loading}>Refresh</button>
        </div>
        <div className="admissions-applications-filters">
          <label className="admin-search">
            <span className="sr-only">Search applications</span>
            <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search applicant, email, exam or ID" />
          </label>
          <label className="admissions-exam-filter">Examination
            <select value={examFilter} onChange={(event) => setExamFilter(event.target.value)}>
              <option value="all">All examinations</option>
              {examOptions.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
            </select>
          </label>
        </div>

        {loading ? <div className="admin-empty-inline" role="status">Loading admissions applications…</div> : loadError ? (
          <RetryState message={loadError} onRetry={refresh} loading={loading} />
        ) : filteredApplications.length ? (
          <div className="admin-table-wrap">
            <table className="admin-table admissions-applications-table">
              <thead><tr><th>Applicant</th><th>Email</th><th>Examination</th><th>Fee</th><th>Payment proof</th><th>Submitted</th><th>Details</th></tr></thead>
              <tbody>
                {filteredApplications.map((application) => (
                  <tr key={application.id}>
                    <td><strong>{application.applicant_name}</strong></td>
                    <td>{application.applicant_email}</td>
                    <td>{application.exam_title}</td>
                    <td>{application.registration_fee}</td>
                    <td>{application.has_payment_proof ? <span className="admissions-proof-present">Uploaded</span> : <span className="admissions-proof-missing">Not provided</span>}</td>
                    <td>{formatDate(application.created_at)}</td>
                    <td><button type="button" className="text-button" onClick={() => openDetails(application)}>View application</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title={query || examFilter !== 'all' ? 'No matching applications' : 'No applications yet'} description={query || examFilter !== 'all' ? 'Try another search term or examination filter.' : 'New standardized examination applications will appear here after the database setup and updated form are live.'} />
        )}
      </section>

      {detailLoading && <section className="admin-panel admin-empty-inline" role="status">Loading application details and secure file links…</section>}
      {detailError && <p className="field-error" role="alert">{detailError}</p>}
      {selectedApplication && <ApplicationDetail application={selectedApplication} onClose={() => setSelectedApplication(null)} />}
    </>
  );
}
