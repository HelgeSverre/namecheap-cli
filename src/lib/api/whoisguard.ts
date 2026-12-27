import { NamecheapClient } from './client.js';
import { parseXmlBoolean } from './parser.js';

export interface WhoisGuardItem {
  id: string;
  domainName: string;
  enabled: boolean;
  expireDate: string;
  status: string;
  emailHash: string;
}

interface RawWhoisGuardItem {
  '@_ID': string | number;
  '@_DomainName': string;
  '@_Enabled'?: boolean | string | number;
  '@_Expires'?: string;
  '@_ExpDate'?: string;
  '@_Status': string;
  '@_EmailHash'?: string;
}

interface RawPaging {
  TotalItems?: number;
  CurrentPage?: number;
  PageSize?: number;
}

export interface WhoisGuardListResult {
  items: WhoisGuardItem[];
  totalItems: number;
  currentPage: number;
  pageSize: number;
}

export async function getWhoisGuardList(
  client: NamecheapClient,
  options: { page?: number; pageSize?: number } = {},
): Promise<WhoisGuardListResult> {
  const params: Record<string, string | number | boolean> = {};

  if (options.page) params.Page = options.page;
  if (options.pageSize) params.PageSize = options.pageSize;

  const response = await client.request('namecheap.whoisguard.getList', params);
  const data = NamecheapClient.handleResponse(response) as {
    WhoisguardGetListResult?: {
      '@_Type'?: string;
      Whoisguard?: RawWhoisGuardItem | RawWhoisGuardItem[];
      Paging?: RawPaging;
    };
    Paging?: RawPaging;
  };

  const result = data.WhoisguardGetListResult;
  if (!result) {
    return { items: [], totalItems: 0, currentPage: 1, pageSize: 20 };
  }

  const rawItems = result.Whoisguard;
  let items: WhoisGuardItem[] = [];

  if (rawItems) {
    const itemList = Array.isArray(rawItems) ? rawItems : [rawItems];
    items = itemList.map((item) => {
      const status = item['@_Status'] || '';
      const enabled =
        item['@_Enabled'] !== undefined
          ? parseXmlBoolean(item['@_Enabled'])
          : status.toLowerCase().includes('enabled');
      return {
        id: String(item['@_ID']),
        domainName: item['@_DomainName'] || '',
        enabled,
        expireDate: item['@_Expires'] || item['@_ExpDate'] || '',
        status,
        emailHash: item['@_EmailHash'] || '',
      };
    });
  }

  // Namecheap returns <Paging> as a sibling of <WhoisguardGetListResult>; fall back to nested Paging
  const paging = data.Paging ?? result.Paging;

  return {
    items,
    totalItems: paging?.TotalItems ?? items.length,
    currentPage: paging?.CurrentPage ?? 1,
    pageSize: paging?.PageSize ?? 20,
  };
}

export async function enableWhoisGuard(
  client: NamecheapClient,
  whoisguardId: string,
  forwardedToEmail: string,
): Promise<boolean> {
  const response = await client.request('namecheap.whoisguard.enable', {
    WhoisguardID: whoisguardId,
    ForwardedToEmail: forwardedToEmail,
  });

  NamecheapClient.handleResponse(response);
  return true;
}

export async function disableWhoisGuard(
  client: NamecheapClient,
  whoisguardId: string,
): Promise<boolean> {
  const response = await client.request('namecheap.whoisguard.disable', {
    WhoisguardID: whoisguardId,
  });

  NamecheapClient.handleResponse(response);
  return true;
}

export async function allotWhoisGuard(
  client: NamecheapClient,
  whoisguardId: string,
  domainName: string,
): Promise<boolean> {
  const response = await client.request('namecheap.whoisguard.allot', {
    WhoisguardID: whoisguardId,
    DomainName: domainName,
  });

  NamecheapClient.handleResponse(response);
  return true;
}

export async function unallotWhoisGuard(
  client: NamecheapClient,
  whoisguardId: string,
): Promise<boolean> {
  const response = await client.request('namecheap.whoisguard.unallot', {
    WhoisguardID: whoisguardId,
  });

  NamecheapClient.handleResponse(response);
  return true;
}

export interface WhoisGuardRenewalResult {
  whoisguardId: string;
  years: number;
  renewed: boolean;
  chargedAmount: number;
  orderId: number;
  transactionId: number;
}

export async function renewWhoisGuard(
  client: NamecheapClient,
  whoisguardId: string,
  years = 1,
  promoCode?: string,
): Promise<WhoisGuardRenewalResult> {
  const params: Record<string, string | number | boolean> = {
    WhoisguardID: whoisguardId,
    Years: years,
  };

  if (promoCode) {
    params.PromotionCode = promoCode;
  }

  const response = await client.request('namecheap.whoisguard.renew', params);
  const data = NamecheapClient.handleResponse(response) as {
    WhoisguardRenewResult?: {
      '@_WhoisguardId': string | number;
      '@_Years': number;
      '@_Renew': boolean | string | number;
      '@_OrderId': number;
      '@_TransactionId': number;
      '@_ChargedAmount': number | string;
    };
  };

  const result = data.WhoisguardRenewResult;
  if (!result) {
    throw new Error('No renewal result returned from API');
  }

  return {
    whoisguardId: String(result['@_WhoisguardId']),
    years: result['@_Years'],
    renewed: parseXmlBoolean(result['@_Renew']),
    chargedAmount: Number(result['@_ChargedAmount']) || 0,
    orderId: result['@_OrderId'],
    transactionId: result['@_TransactionId'],
  };
}

// Helper function to find WhoisGuard by domain (paginates if needed)
export async function findWhoisGuardByDomain(
  client: NamecheapClient,
  domain: string,
): Promise<WhoisGuardItem | null> {
  const target = domain.toLowerCase();
  const pageSize = 100;
  let page = 1;

  while (true) {
    const result = await getWhoisGuardList(client, { page, pageSize });
    const match = result.items.find((item) => item.domainName.toLowerCase() === target);
    if (match) {
      return match;
    }

    if (result.items.length === 0 || page * pageSize >= result.totalItems) {
      return null;
    }
    page++;
  }
}
