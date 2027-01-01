'use client';

import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import {
  Button,
  Card,
  CardHeader,
  CardTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
  List,
  ListItem,
  MenuItem,
  SegmentedControl,
  SegmentedControlItem,
  Stat,
  Switch,
} from '../index';
import './motion-demo.css';

interface Deal {
  id: number;
  customer: string;
}

const CUSTOMERS = ['An Phat', 'Minh Long', 'Hoa Binh', 'Sao Mai', 'Dai Viet', 'Truong Son'];
const dealOf = (id: number): Deal => ({ id, customer: CUSTOMERS[id % CUSTOMERS.length]! });
/** The list has room for so many. */
const MOST_DEALS = 5;

/** What was won in each period, in dollars. */
const WON = { week: 18_400, month: 76_250, quarter: 241_900 };
type Period = keyof typeof WON;
const PERIODS = Object.keys(WON) as Period[];

/** What can be done to the deals of both panels. */
type Change = 'Add a deal' | 'Remove a deal' | 'Shuffle';
const CHANGES: readonly Change[] = ['Add a deal', 'Remove a deal', 'Shuffle'];

interface PanelProps {
  level: 'soft' | 'lively';
  title: string;
  deals: readonly Deal[];
  onChange: (change: Change) => void;
  period: Period;
  onPeriodChange: (period: Period) => void;
}

/** Everything in it moves at one level: `data-flg-motion` is all that says so. */
function Panel({ level, title, deals, onChange, period, onPeriodChange }: PanelProps) {
  const titleId = useId();
  return (
    <Card asChild data-flg-motion={level}>
      <section aria-labelledby={titleId}>
        <CardHeader className="motion-demo-head">
          <CardTitle id={titleId}>{title}</CardTitle>
          {/* A page has one open menu at a time, so each panel has its own. */}
          <DropdownMenu>
            <DropdownMenuTrigger
              variant="secondary"
              size="sm"
              aria-label={`Actions, ${title.toLowerCase()}`}
            >
              Actions
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {CHANGES.map((change) => (
                <MenuItem key={change} onSelect={() => onChange(change)}>
                  {change}
                </MenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </CardHeader>
        <Stat
          label="Won deals"
          value={WON[period]}
          format={{ style: 'currency', currency: 'USD', maximumFractionDigits: 0 }}
          surface={false}
          size="sm"
        />
        <SegmentedControl
          aria-label={`Period, ${title.toLowerCase()}`}
          value={period}
          onValueChange={(value) => onPeriodChange(value as Period)}
          size="sm"
          fullWidth
        >
          <SegmentedControlItem value="week">Week</SegmentedControlItem>
          <SegmentedControlItem value="month">Month</SegmentedControlItem>
          <SegmentedControlItem value="quarter">Quarter</SegmentedControlItem>
        </SegmentedControl>
        <div className="motion-demo-deals">
          <List variant="plain" size="sm" aria-label={`Deals, ${title.toLowerCase()}`}>
            {/* The `key` is the id of the deal. By its index, no row would ever move. */}
            {deals.map(({ id, customer }) => (
              <ListItem key={id} title={customer} end={`DL-${id}`} />
            ))}
          </List>
        </div>
      </section>
    </Card>
  );
}

/** On `<html>`, with any value but `"false"`, it runs the motion also where the device asks for less. */
const ALWAYS = 'data-flg-motion-always';
/** The value that the switch writes: another one was written by somebody else. */
const OURS = 'demo';

const readAlways = () => document.documentElement.getAttribute(ALWAYS);
const watchAlways = (onChange: () => void) => {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributeFilter: [ALWAYS] });
  return () => observer.disconnect();
};

/** Takes back what the switch wrote. What somebody else has written since then stays. */
function putBack(before: string | null): void {
  if (readAlways() !== OURS) return;
  if (before === null) document.documentElement.removeAttribute(ALWAYS);
  else document.documentElement.setAttribute(ALWAYS, before);
}

/**
 * Says why nothing moves, with a switch that runs the motion of this page all the same. It is seen
 * only on a device that asks for less motion (motion-demo.css), and not when the motion runs there
 * already, as with the toolbar of this site.
 */
function RunTheMotion() {
  const textId = useId();
  const always = useSyncExternalStore(watchAlways, readAlways, () => null);
  const before = useRef<string | null>(null);
  // The attribute is for the whole page, and would outlive the demo.
  useEffect(() => () => putBack(before.current), []);

  if (always !== null && always !== 'false' && always !== OURS) return null;
  const turn = (isOn: boolean) => {
    if (isOn) {
      before.current = readAlways();
      document.documentElement.setAttribute(ALWAYS, OURS);
    } else putBack(before.current);
  };
  return (
    <div className="motion-demo-note">
      <p id={textId}>
        Your device asks for less motion, and the library does as it asks. This switch runs the
        motion all the same: on this page alone, until you turn it off or leave.
      </p>
      <Switch checked={always === OURS} onCheckedChange={turn} aria-describedby={textId}>
        Run the motion on this page
      </Switch>
    </div>
  );
}

/** The same content twice, one at each level of motion, and one set of buttons that changes both. */
export function MotionDemo() {
  const [deals, setDeals] = useState<readonly Deal[]>(() => [104, 103, 102, 101].map(dealOf));
  const lastId = useRef(104);
  const [period, setPeriod] = useState<Period>('week');

  const change = (what: Change) => {
    if (what === 'Add a deal') {
      const deal = dealOf((lastId.current += 1));
      setDeals((now) => [deal, ...now].slice(0, MOST_DEALS));
    } else if (what === 'Remove a deal') {
      setDeals((now) => now.filter((_, at) => at !== Math.floor((now.length - 1) / 2)));
    } else {
      // Every other one first: never the order that is there, which a real shuffle can give.
      setDeals((now) => [1, 0].flatMap((part) => now.filter((_, at) => at % 2 === part)));
    }
  };
  const nextPeriod = PERIODS[(PERIODS.indexOf(period) + 1) % PERIODS.length]!;
  const panel = { deals, onChange: change, period, onPeriodChange: setPeriod };

  return (
    <div className="motion-demo">
      <RunTheMotion />
      <div className="motion-demo-buttons" role="group" aria-label="Change both panels">
        {CHANGES.map((what) => (
          <Button key={what} variant="secondary" size="sm" onClick={() => change(what)}>
            {what}
          </Button>
        ))}
        <Button variant="secondary" size="sm" onClick={() => setPeriod(nextPeriod)}>
          Next period
        </Button>
      </div>
      <div className="motion-demo-panels">
        <Panel level="soft" title="Soft" {...panel} />
        <Panel level="lively" title="Lively" {...panel} />
      </div>
    </div>
  );
}
