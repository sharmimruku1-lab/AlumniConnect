import { useState } from 'react';
import { IconInbox, IconUserSearch, IconUsersGroup } from '@tabler/icons-react';
import { PageHeader, TabBar } from '@/components/ui';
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
      <PageHeader title="Network" subtitle="Find classmates, answer requests and keep up with your connections." />
      <TabBar
        label="Network"
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'discover', label: 'Discover', icon: IconUserSearch },
          { id: 'requests', label: 'Requests', icon: IconInbox, count: requests?.length ?? 0 },
          { id: 'connections', label: 'Your connections', icon: IconUsersGroup, count: connections?.length ?? 0 },
        ]}
      />

      {tab === 'discover' && <DiscoverGrid />}
      {tab === 'requests' && <RequestsList />}
      {tab === 'connections' && <ConnectionsGrid />}
    </>
  );
}
