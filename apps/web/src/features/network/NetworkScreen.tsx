import { useState } from 'react';
import { TabBar } from '@/components/ui';
import type { NetworkSubtab } from '@/types';
import { useAppStore } from '@/stores/useAppStore';
import { DiscoverGrid } from './DiscoverGrid';
import { RequestsList } from './RequestsList';
import { ConnectionsGrid } from './ConnectionsGrid';

/** Module 7 (Alumni Network) from the SRS: discover, incoming requests, and my connections. */
export function NetworkScreen() {
  const requestCount = useAppStore((s) => s.requests.length);
  const connectionCount = useAppStore((s) => s.connections.length);
  const [tab, setTab] = useState<NetworkSubtab>('discover');

  return (
    <>
      <TabBar
        label="Network"
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'discover', label: '🔎 Discover' },
          { id: 'requests', label: `📥 Requests (${requestCount})` },
          { id: 'connections', label: `🤝 My Network (${connectionCount})` },
        ]}
      />

      {tab === 'discover' && <DiscoverGrid />}
      {tab === 'requests' && <RequestsList />}
      {tab === 'connections' && <ConnectionsGrid />}
    </>
  );
}
