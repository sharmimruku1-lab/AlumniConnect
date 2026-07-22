import { useState } from 'react';
import { TabBar } from '@/components/ui';
import type { NetworkSubtab } from '@/types';
import { DiscoverGrid } from './DiscoverGrid';
import { RequestsList } from './RequestsList';
import { ConnectionsGrid } from './ConnectionsGrid';
import { useConnectionRequestsQuery, useConnectionsQuery } from './networkApi';

/** Module 7 (Alumni Network) from the SRS: discover, incoming requests, and my connections. */
export function NetworkScreen() {
  const { data: requests } = useConnectionRequestsQuery();
  const { data: connections } = useConnectionsQuery();
  const [tab, setTab] = useState<NetworkSubtab>('discover');

  return (
    <>
      <TabBar
        label="Network"
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'discover', label: '🔎 Discover' },
          { id: 'requests', label: `📥 Requests (${requests?.length ?? 0})` },
          { id: 'connections', label: `🤝 My Network (${connections?.length ?? 0})` },
        ]}
      />

      {tab === 'discover' && <DiscoverGrid />}
      {tab === 'requests' && <RequestsList />}
      {tab === 'connections' && <ConnectionsGrid />}
    </>
  );
}
