'use client';

import { useState, useCallback, useRef } from 'react';

const ENDPOINTS = [
  { id: 'get_authorization', method: 'GET', name: 'Show Authorization Details', path: '/v2/payments/authorizations/{authorization_id}', group: 'Authorizations' },
  { id: 'capture_authorization', method: 'POST', name: 'Capture Authorization', path: '/v2/payments/authorizations/{authorization_id}/capture', group: 'Authorizations' },
  { id: 'reauthorize', method: 'POST', name: 'Reauthorize Payment', path: '/v2/payments/authorizations/{authorization_id}/reauthorize', group: 'Authorizations' },
  { id: 'void_authorization', method: 'POST', name: 'Void Authorization', path: '/v2/payments/authorizations/{authorization_id}/void', group: 'Authorizations' },
  { id: 'get_capture', method: 'GET', name: 'Show Capture Details', path: '/v2/payments/captures/{capture_id}', group: 'Captures' },
  { id: 'refund_capture', method: 'POST', name: 'Refund Capture', path: '/v2/payments/captures/{capture_id}/refund', group: 'Captures' },
  { id: 'get_refund', method: 'GET', name: 'Show Refund Details', path: '/v2/payments/refunds/{refund_id}', group: 'Refunds' },
];

const CURRENCY_CODES = ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'JPY', 'CNY', 'BRL', 'MXN', 'INR', 'SGD', 'HKD', 'NZD', 'CHF', 'SEK', 'NOK', 'DKK', 'PLN', 'CZK', 'HUF', 'ILS', 'PHP', 'THB', 'TWD', 'RUB'];

function syntaxHighlight(json) {
  if (typeof json !== 'string') {
    json = JSON.stringify(json, null, 2);
  }
  return json
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/("(\\u[\da-fA-F]{4}|\\[^u]|[^\\"])*"(\s*:)?)/g, (match) => {
      let cls = 'color: #a5d6ff;'; // string
      if (/:\s*$/.test(match)) {
        cls = 'color: #7ee787;'; // key
      }
      return `<span style="${cls}">${match}</span>`;
    })
    .replace(/\b(true|false)\b/g, '<span style="color: #ff7b72;">$1</span>')
    .replace(/\b(null)\b/g, '<span style="color: #8b949e;">$1</span>')
    .replace(/\b(-?\d+\.?\d*([eE][+-]?\d+)?)\b/g, '<span style="color: #d2a8ff;">$1</span>');
}

function getStatusClass(status) {
  if (!status) return '';
  if (status >= 200 && status < 300) return 'status-2xx';
  if (status >= 400 && status < 500) return 'status-4xx';
  return 'status-5xx';
}

export default function Home() {
  const [clientId, setClientId] = useState('');
  const [clientSecret, setClientSecret] = useState('');
  const [environment, setEnvironment] = useState('sandbox');
  const [activeEndpoint, setActiveEndpoint] = useState('get_authorization');
  const [loading, setLoading] = useState(false);
  const [debugTab, setDebugTab] = useState('api_request');
  const [result, setResult] = useState(null);
  const [toast, setToast] = useState(null);

  // Params state
  const [params, setParams] = useState({
    authorization_id: '',
    capture_id: '',
    refund_id: '',
    amount: '',
    currency_code: 'USD',
    invoice_id: '',
    note_to_payer: '',
    final_capture: false,
    soft_descriptor: '',
    custom_id: '',
    paypal_request_id: '',
    paypal_auth_assertion: '',
  });

  const updateParam = useCallback((key, value) => {
    setParams(p => ({ ...p, [key]: value }));
  }, []);

  const showToast = useCallback((msg, type = 'error') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  }, []);

  const copyToClipboard = useCallback((text) => {
    navigator.clipboard.writeText(typeof text === 'string' ? text : JSON.stringify(text, null, 2));
    showToast('Copied to clipboard', 'success');
  }, [showToast]);

  const executeRequest = useCallback(async () => {
    if (!clientId || !clientSecret) {
      showToast('Enter Client ID and Secret first');
      return;
    }

    setLoading(true);
    setResult(null);

    try {
      const res = await fetch('/api/paypal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientId,
          clientSecret,
          environment,
          action: activeEndpoint,
          params,
        }),
      });

      const data = await res.json();
      setResult(data);
      setDebugTab('api_request');

      if (data.error) {
        showToast(data.error, 'error');
      } else {
        showToast('Request successful', 'success');
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [clientId, clientSecret, environment, activeEndpoint, params, showToast]);

  const activeEp = ENDPOINTS.find(e => e.id === activeEndpoint);
  const baseUrl = environment === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com';

  const renderParams = () => {
    switch (activeEndpoint) {
      case 'get_authorization':
      case 'capture_authorization':
      case 'void_authorization':
      case 'reauthorize':
        return (
          <>
            <div className="form-group">
              <label>Authorization ID *</label>
              <input
                type="text"
                placeholder="e.g. 0VF52814937998046"
                value={params.authorization_id}
                onChange={e => updateParam('authorization_id', e.target.value)}
              />
            </div>

            {(activeEndpoint === 'capture_authorization' || activeEndpoint === 'reauthorize') && (
              <>
                <div className="form-group">
                  <label>Amount {activeEndpoint === 'capture_authorization' ? '(optional - full if empty)' : '(optional)'}</label>
                  <input
                    type="text"
                    placeholder="e.g. 10.00"
                    value={params.amount}
                    onChange={e => updateParam('amount', e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label>Currency Code</label>
                  <select value={params.currency_code} onChange={e => updateParam('currency_code', e.target.value)}>
                    {CURRENCY_CODES.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              </>
            )}

            {activeEndpoint === 'capture_authorization' && (
              <>
                <div className="form-group">
                  <label>Invoice ID (optional)</label>
                  <input
                    type="text"
                    placeholder="Your invoice ID"
                    value={params.invoice_id}
                    onChange={e => updateParam('invoice_id', e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label>Note to Payer (optional)</label>
                  <input
                    type="text"
                    placeholder="Note visible to payer"
                    value={params.note_to_payer}
                    onChange={e => updateParam('note_to_payer', e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label>Soft Descriptor (optional)</label>
                  <input
                    type="text"
                    placeholder="Statement descriptor (max 22 chars)"
                    value={params.soft_descriptor}
                    onChange={e => updateParam('soft_descriptor', e.target.value)}
                    maxLength={22}
                  />
                </div>
                <div className="form-group">
                  <div className="checkbox-group">
                    <input
                      type="checkbox"
                      id="final_capture"
                      checked={params.final_capture}
                      onChange={e => updateParam('final_capture', e.target.checked)}
                    />
                    <label htmlFor="final_capture">Final Capture (no additional captures)</label>
                  </div>
                </div>
              </>
            )}
          </>
        );

      case 'get_capture':
      case 'refund_capture':
        return (
          <>
            <div className="form-group">
              <label>Capture ID *</label>
              <input
                type="text"
                placeholder="e.g. 74L756601X447022Y"
                value={params.capture_id}
                onChange={e => updateParam('capture_id', e.target.value)}
              />
            </div>

            {activeEndpoint === 'refund_capture' && (
              <>
                <div className="form-group">
                  <label>Amount (optional - full refund if empty)</label>
                  <input
                    type="text"
                    placeholder="e.g. 5.00"
                    value={params.amount}
                    onChange={e => updateParam('amount', e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label>Currency Code</label>
                  <select value={params.currency_code} onChange={e => updateParam('currency_code', e.target.value)}>
                    {CURRENCY_CODES.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label>Invoice ID (optional)</label>
                  <input
                    type="text"
                    placeholder="Refund invoice ID"
                    value={params.invoice_id}
                    onChange={e => updateParam('invoice_id', e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label>Note to Payer (optional)</label>
                  <input
                    type="text"
                    placeholder="Reason for refund"
                    value={params.note_to_payer}
                    onChange={e => updateParam('note_to_payer', e.target.value)}
                  />
                </div>
              </>
            )}
          </>
        );

      case 'get_refund':
        return (
          <div className="form-group">
            <label>Refund ID *</label>
            <input
              type="text"
              placeholder="e.g. 1JU08902781691411"
              value={params.refund_id}
              onChange={e => updateParam('refund_id', e.target.value)}
            />
          </div>
        );

      default:
        return null;
    }
  };

  const groupedEndpoints = ENDPOINTS.reduce((acc, ep) => {
    if (!acc[ep.group]) acc[ep.group] = [];
    acc[ep.group].push(ep);
    return acc;
  }, {});

  return (
    <div className="app-container">
      {/* Header */}
      <header className="app-header">
        <div className="app-title">
          <span className="pp-icon">⚡</span>
          PayPal Payments V2 Tester
          <span className="version">v2.0</span>
        </div>
        <div className="connection-indicator">
          <span className={`indicator-dot ${environment}`}></span>
          <span style={{ color: environment === 'live' ? 'var(--accent-red)' : 'var(--accent-orange)' }}>
            {environment === 'live' ? 'LIVE' : 'SANDBOX'}
          </span>
        </div>
      </header>

      {/* Config */}
      <div className="config-panel">
        <div className="config-grid">
          <div className="form-group">
            <label>Client ID</label>
            <input
              type="text"
              placeholder="Your PayPal Client ID"
              value={clientId}
              onChange={e => setClientId(e.target.value)}
              spellCheck={false}
            />
          </div>
          <div className="form-group">
            <label>Client Secret</label>
            <input
              type="password"
              placeholder="Your PayPal Client Secret"
              value={clientSecret}
              onChange={e => setClientSecret(e.target.value)}
              spellCheck={false}
            />
          </div>
          <div className="form-group">
            <label>Environment</label>
            <div className="env-toggle">
              <button
                className={environment === 'sandbox' ? 'active-sandbox' : ''}
                onClick={() => setEnvironment('sandbox')}
              >
                Sandbox
              </button>
              <button
                className={environment === 'live' ? 'active-live' : ''}
                onClick={() => setEnvironment('live')}
              >
                Live
              </button>
            </div>
          </div>
        </div>
        <div className="config-row-full">
          <div className="form-group">
            <label>PayPal-Request-Id (optional, idempotency)</label>
            <input
              type="text"
              placeholder="Unique ID for idempotent requests"
              value={params.paypal_request_id}
              onChange={e => updateParam('paypal_request_id', e.target.value)}
              spellCheck={false}
            />
          </div>
          <div className="form-group">
            <label>PayPal-Auth-Assertion (optional, 3rd party)</label>
            <input
              type="text"
              placeholder="JWT assertion for partner calls"
              value={params.paypal_auth_assertion}
              onChange={e => updateParam('paypal_auth_assertion', e.target.value)}
              spellCheck={false}
            />
          </div>
        </div>
      </div>

      {/* Main layout */}
      <div className="main-grid">
        {/* Sidebar */}
        <div className="sidebar">
          <div className="sidebar-title">Endpoints</div>
          {Object.entries(groupedEndpoints).map(([group, eps]) => (
            <div key={group}>
              <div className="section-divider">{group}</div>
              <div className="endpoint-list">
                {eps.map(ep => (
                  <div
                    key={ep.id}
                    className={`endpoint-item ${activeEndpoint === ep.id ? 'active' : ''}`}
                    onClick={() => setActiveEndpoint(ep.id)}
                  >
                    <span className={`endpoint-method ${ep.method === 'GET' ? 'method-get' : 'method-post'}`}>
                      {ep.method}
                    </span>
                    <span className="endpoint-name">{ep.name}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Content */}
        <div className="content-area">
          {/* Request Card */}
          <div className="content-card">
            <div className="card-header">
              <span className="card-title">
                <span className={`endpoint-method ${activeEp.method === 'GET' ? 'method-get' : 'method-post'}`}>
                  {activeEp.method}
                </span>
                {activeEp.name}
              </span>
            </div>
            <div className="card-body">
              <div className="endpoint-path">
                <span className={`ep-method ${activeEp.method === 'GET' ? 'method-get' : 'method-post'}`} style={{ background: 'none', padding: 0 }}>
                  {activeEp.method}
                </span>
                <span className="ep-url">{baseUrl}{activeEp.path}</span>
              </div>

              <div className="params-grid">
                {renderParams()}
              </div>

              <div className="btn-actions">
                <button className="btn-primary" onClick={executeRequest} disabled={loading}>
                  {loading ? <><span className="loading-spinner"></span> Sending...</> : <>▶ Execute</>}
                </button>
              </div>
            </div>
          </div>

          {/* Results */}
          {result && (
            <>
              {/* Response Summary */}
              <div className="content-card">
                <div className="card-header">
                  <span className="card-title">
                    Response
                    {result.apiDebug?.response?.status && (
                      <span className={`status-badge ${getStatusClass(result.apiDebug.response.status)}`}>
                        {result.apiDebug.response.status} {result.apiDebug.response.statusText}
                      </span>
                    )}
                    {result.apiDebug?.response?.duration_ms !== undefined && (
                      <span className="duration-badge">{result.apiDebug.response.duration_ms}ms</span>
                    )}
                  </span>
                  <button
                    className="copy-btn"
                    onClick={() => copyToClipboard(result.data)}
                  >
                    Copy JSON
                  </button>
                </div>
                <div className="debug-content">
                  <div
                    className="json-viewer"
                    dangerouslySetInnerHTML={{
                      __html: result.data ? syntaxHighlight(JSON.stringify(result.data, null, 2)) : '<span style="color: var(--text-muted);">No response body (204)</span>'
                    }}
                  />
                </div>
              </div>

              {/* HTTP Debug */}
              <div className="debug-panel">
                <div className="debug-tabs">
                  <button
                    className={`debug-tab ${debugTab === 'api_request' ? 'active' : ''}`}
                    onClick={() => setDebugTab('api_request')}
                  >
                    API Request
                  </button>
                  <button
                    className={`debug-tab ${debugTab === 'api_response' ? 'active' : ''}`}
                    onClick={() => setDebugTab('api_response')}
                  >
                    API Response Headers
                  </button>
                  <button
                    className={`debug-tab ${debugTab === 'auth_request' ? 'active' : ''}`}
                    onClick={() => setDebugTab('auth_request')}
                  >
                    Auth Request
                  </button>
                  <button
                    className={`debug-tab ${debugTab === 'auth_response' ? 'active' : ''}`}
                    onClick={() => setDebugTab('auth_response')}
                  >
                    Auth Response
                  </button>
                  <button
                    className={`debug-tab ${debugTab === 'curl' ? 'active' : ''}`}
                    onClick={() => setDebugTab('curl')}
                  >
                    cURL
                  </button>
                </div>
                <div className="debug-content">
                  {debugTab === 'api_request' && result.apiDebug && (
                    <div className="json-viewer">
                      <div style={{ color: 'var(--accent-green)', marginBottom: 8 }}>
                        {result.apiDebug.request.method} {result.apiDebug.request.url}
                      </div>
                      <div style={{ color: 'var(--text-muted)', marginBottom: 4 }}>── Headers ──</div>
                      <div dangerouslySetInnerHTML={{ __html: syntaxHighlight(JSON.stringify(result.apiDebug.request.headers, null, 2)) }} />
                      {result.apiDebug.request.body !== undefined && (
                        <>
                          <div style={{ color: 'var(--text-muted)', marginTop: 12, marginBottom: 4 }}>── Body ──</div>
                          <div dangerouslySetInnerHTML={{ __html: syntaxHighlight(JSON.stringify(result.apiDebug.request.body, null, 2)) }} />
                        </>
                      )}
                    </div>
                  )}
                  {debugTab === 'api_response' && result.apiDebug && (
                    <div className="json-viewer">
                      <div style={{ marginBottom: 8 }}>
                        <span className={`status-badge ${getStatusClass(result.apiDebug.response.status)}`}>
                          {result.apiDebug.response.status}
                        </span>
                        <span style={{ marginLeft: 8, color: 'var(--text-muted)' }}>
                          {result.apiDebug.response.duration_ms}ms
                        </span>
                      </div>
                      <div style={{ color: 'var(--text-muted)', marginBottom: 4 }}>── Response Headers ──</div>
                      <div dangerouslySetInnerHTML={{ __html: syntaxHighlight(JSON.stringify(result.apiDebug.response.headers, null, 2)) }} />
                    </div>
                  )}
                  {debugTab === 'auth_request' && result.authDebug && (
                    <div className="json-viewer">
                      <div style={{ color: 'var(--accent-orange)', marginBottom: 8 }}>
                        {result.authDebug.request.method} {result.authDebug.request.url}
                      </div>
                      <div style={{ color: 'var(--text-muted)', marginBottom: 4 }}>── Headers ──</div>
                      <div dangerouslySetInnerHTML={{ __html: syntaxHighlight(JSON.stringify(result.authDebug.request.headers, null, 2)) }} />
                      <div style={{ color: 'var(--text-muted)', marginTop: 12, marginBottom: 4 }}>── Body ──</div>
                      <div>{result.authDebug.request.body}</div>
                    </div>
                  )}
                  {debugTab === 'auth_response' && result.authDebug && (
                    <div className="json-viewer">
                      <div style={{ marginBottom: 8 }}>
                        <span className={`status-badge ${getStatusClass(result.authDebug.response.status)}`}>
                          {result.authDebug.response.status}
                        </span>
                        <span style={{ marginLeft: 8, color: 'var(--text-muted)' }}>
                          {result.authDebug.response.duration_ms}ms
                        </span>
                      </div>
                      <div style={{ color: 'var(--text-muted)', marginBottom: 4 }}>── Response Headers ──</div>
                      <div dangerouslySetInnerHTML={{ __html: syntaxHighlight(JSON.stringify(result.authDebug.response.headers, null, 2)) }} />
                      <div style={{ color: 'var(--text-muted)', marginTop: 12, marginBottom: 4 }}>── Response Body ──</div>
                      <div dangerouslySetInnerHTML={{ __html: syntaxHighlight(JSON.stringify(result.authDebug.response.body, null, 2)) }} />
                    </div>
                  )}
                  {debugTab === 'curl' && result.apiDebug && (
                    <div className="json-viewer">
                      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 8 }}>
                        <button className="copy-btn" onClick={() => copyToClipboard(generateCurl(result))}>
                          Copy cURL
                        </button>
                      </div>
                      <div style={{ color: 'var(--accent-cyan)', whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>
                        {generateCurl(result)}
                      </div>
                    </div>
                  )}
                  {!result.apiDebug && !result.authDebug && (
                    <div className="json-viewer" style={{ color: 'var(--text-muted)' }}>
                      No debug data available
                    </div>
                  )}
                </div>
              </div>
            </>
          )}

          {!result && (
            <div className="content-card">
              <div className="card-body">
                <div className="empty-state">
                  <div className="icon">📡</div>
                  <p>Configure your credentials above and select an endpoint to get started.</p>
                  <p style={{ marginTop: 8, color: 'var(--text-muted)', fontSize: 12 }}>
                    Full HTTP request/response debugging is shown after each call.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Toast */}
      {toast && (
        <div className={`toast toast-${toast.type}`}>
          {toast.msg}
        </div>
      )}
    </div>
  );
}

function generateCurl(result) {
  if (!result?.apiDebug?.request) return '';
  const { method, url, headers, body } = result.apiDebug.request;
  let curl = `curl -X ${method} '${url}'`;

  Object.entries(headers).forEach(([k, v]) => {
    curl += ` \\\n  -H '${k}: ${v}'`;
  });

  if (body && method === 'POST') {
    curl += ` \\\n  -d '${JSON.stringify(body)}'`;
  }

  return curl;
}
