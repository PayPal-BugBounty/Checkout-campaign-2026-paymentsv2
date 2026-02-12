import { NextResponse } from 'next/server';

export async function POST(request) {
  try {
    const body = await request.json();
    const { clientId, clientSecret, environment, action, params } = body;

    if (!clientId || !clientSecret) {
      return NextResponse.json({ error: 'Client ID and Secret are required' }, { status: 400 });
    }

    const baseUrl = environment === 'live'
      ? 'https://api-m.paypal.com'
      : 'https://api-m.sandbox.paypal.com';

    // Step 1: Get access token
    const authString = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
    const tokenStartTime = Date.now();
    const tokenRes = await fetch(`${baseUrl}/v1/oauth2/token`, {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${authString}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: 'grant_type=client_credentials',
    });

    const tokenData = await tokenRes.json();
    const tokenDuration = Date.now() - tokenStartTime;

    const authDebug = {
      request: {
        method: 'POST',
        url: `${baseUrl}/v1/oauth2/token`,
        headers: {
          'Authorization': `Basic ${authString.substring(0, 10)}...REDACTED`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: 'grant_type=client_credentials',
      },
      response: {
        status: tokenRes.status,
        statusText: tokenRes.statusText,
        headers: Object.fromEntries(tokenRes.headers.entries()),
        body: { ...tokenData, access_token: tokenData.access_token ? `${tokenData.access_token.substring(0, 20)}...REDACTED` : undefined },
        duration_ms: tokenDuration,
      },
    };

    if (!tokenRes.ok) {
      return NextResponse.json({
        error: 'Authentication failed',
        authDebug,
        apiDebug: null,
        data: null,
      });
    }

    const accessToken = tokenData.access_token;

    // Step 2: Make the actual API call
    let url, method, reqBody, reqHeaders;

    switch (action) {
      case 'get_capture':
        url = `${baseUrl}/v2/payments/captures/${params.capture_id}`;
        method = 'GET';
        break;

      case 'refund_capture':
        url = `${baseUrl}/v2/payments/captures/${params.capture_id}/refund`;
        method = 'POST';
        reqBody = {};
        if (params.amount) {
          reqBody.amount = {
            value: params.amount,
            currency_code: params.currency_code || 'USD',
          };
        }
        if (params.invoice_id) reqBody.invoice_id = params.invoice_id;
        if (params.note_to_payer) reqBody.note_to_payer = params.note_to_payer;
        break;

      case 'get_authorization':
        url = `${baseUrl}/v2/payments/authorizations/${params.authorization_id}`;
        method = 'GET';
        break;

      case 'capture_authorization':
        url = `${baseUrl}/v2/payments/authorizations/${params.authorization_id}/capture`;
        method = 'POST';
        reqBody = {};
        if (params.amount) {
          reqBody.amount = {
            value: params.amount,
            currency_code: params.currency_code || 'USD',
          };
        }
        if (params.invoice_id) reqBody.invoice_id = params.invoice_id;
        if (params.note_to_payer) reqBody.note_to_payer = params.note_to_payer;
        if (params.final_capture !== undefined) reqBody.final_capture = params.final_capture;
        if (params.soft_descriptor) reqBody.soft_descriptor = params.soft_descriptor;
        break;

      case 'void_authorization':
        url = `${baseUrl}/v2/payments/authorizations/${params.authorization_id}/void`;
        method = 'POST';
        reqBody = {};
        break;

      case 'reauthorize':
        url = `${baseUrl}/v2/payments/authorizations/${params.authorization_id}/reauthorize`;
        method = 'POST';
        reqBody = {};
        if (params.amount) {
          reqBody.amount = {
            value: params.amount,
            currency_code: params.currency_code || 'USD',
          };
        }
        break;

      case 'get_refund':
        url = `${baseUrl}/v2/payments/refunds/${params.refund_id}`;
        method = 'GET';
        break;

      default:
        return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
    }

    reqHeaders = {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      'Prefer': 'return=representation',
    };

    if (params.paypal_request_id) {
      reqHeaders['PayPal-Request-Id'] = params.paypal_request_id;
    }
    if (params.paypal_auth_assertion) {
      reqHeaders['PayPal-Auth-Assertion'] = params.paypal_auth_assertion;
    }

    const fetchOptions = {
      method,
      headers: reqHeaders,
    };

    if (method === 'POST' && reqBody !== undefined) {
      fetchOptions.body = JSON.stringify(reqBody);
    }

    const apiStartTime = Date.now();
    const apiRes = await fetch(url, fetchOptions);
    const apiDuration = Date.now() - apiStartTime;

    let apiData = null;
    const contentType = apiRes.headers.get('content-type');
    if (contentType && contentType.includes('application/json')) {
      apiData = await apiRes.json();
    } else if (apiRes.status !== 204) {
      apiData = await apiRes.text();
    }

    const apiDebug = {
      request: {
        method,
        url,
        headers: {
          ...reqHeaders,
          'Authorization': `Bearer ${accessToken.substring(0, 20)}...REDACTED`,
        },
        body: method === 'POST' ? reqBody : undefined,
      },
      response: {
        status: apiRes.status,
        statusText: apiRes.statusText,
        headers: Object.fromEntries(apiRes.headers.entries()),
        body: apiData,
        duration_ms: apiDuration,
      },
    };

    return NextResponse.json({
      error: apiRes.ok ? null : (apiData?.message || apiData?.error_description || `HTTP ${apiRes.status}`),
      authDebug,
      apiDebug,
      data: apiData,
    });

  } catch (err) {
    return NextResponse.json({
      error: err.message,
      authDebug: null,
      apiDebug: null,
      data: null,
    }, { status: 500 });
  }
}
