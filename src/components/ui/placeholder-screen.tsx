import { router, type Href } from 'expo-router';

import { Button } from './button';
import { Card } from './card';
import { Screen } from './screen';
import { Text } from './text';

type Props = {
  title: string;
  step: string;
  description: string;
  links?: { label: string; href: Href }[];
};

/** Temporary screen used until each feature is built in its step. */
export function PlaceholderScreen({ title, step, description, links = [] }: Props) {
  return (
    <Screen>
      <Text variant="h1">{title}</Text>
      <Card className="gap-2">
        <Text variant="overline" tone="primary">
          {step}
        </Text>
        <Text tone="muted">{description}</Text>
      </Card>
      {links.map((l) => (
        <Button key={l.label} label={l.label} fullWidth onPress={() => router.push(l.href)} />
      ))}
    </Screen>
  );
}
