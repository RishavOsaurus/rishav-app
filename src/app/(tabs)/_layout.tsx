import { Tabs, type TabsScreenOptions } from 'expo-router/js-tabs';

import { Icon, type IconName } from '@/components/icon';
import { PillTabBar } from '@/components/pill-tab-bar';

const tab = (title: string, icon: IconName): TabsScreenOptions => ({
  title,
  tabBarIcon: ({ color }) => <Icon name={icon} color={color} />,
});

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <PillTabBar {...props} />}
      // Tabs are peers: switching is instant, never a slide.
      screenOptions={{ headerShown: false, animation: 'none' }}
    >
      <Tabs.Screen name="index" options={tab('Home', 'home')} />
      <Tabs.Screen name="plan" options={tab('Plan', 'plan')} />
      <Tabs.Screen name="money" options={tab('Money', 'money')} />
      <Tabs.Screen name="documents" options={tab('Documents', 'documents')} />
      <Tabs.Screen name="vault" options={tab('Vault', 'vault')} />
    </Tabs>
  );
}
