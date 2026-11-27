// Sheet A, register data, and Sheet 15, revisions: the kit's, with this atlas's schema.
import { DataSheet as KitData, RevisionsSheet as KitRevisions } from '../app/Store';
import { useAA } from './ui';

function Schema() {
  const { A } = useAA();
  const j = (l: string[]) => l.join(', ');
  return (
    <dl>
      <dt>meta</dt><dd><code>title</code>, <code>org</code>, <code>preparedBy</code>, <code>note</code>, <code>defaultAction</code> (allow, deny), <code>intraSubnet</code> (allow, deny), <code>servicePorts</code> {'{service: port}'}, <code>lateralServices[]</code>, <code>domainPrivileges[]</code>, <code>crownKinds[]</code>, <code>coverageTarget</code> (per cent), <code>activePlacement</code>, <code>scopeName</code>, <code>scopeLong</code>, <code>scopeData</code>, <code>reviewMonths</code>, <code>deviceReviewMonths</code>, <code>review</code> {'{reviewedBy, reviewedOn, approvedBy, approvedOn, nextReview, revision}'}, <code>frameworks[]</code> ({j(A.FRAMEWORKS.map((f: string[]) => f[0]))}).</dd>
      <dt>sites[]</dt><dd><code>id</code>, <code>name</code>, <code>kind</code>, <code>latitude</code>, <code>longitude</code>. <b>siteLinks[]</b>: <code>id</code>, <code>from</code>, <code>to</code>, <code>label</code>.</dd>
      <dt>subnets[]</dt><dd><code>id</code>, <code>name</code>, <code>cidr</code>, <code>zone</code>, <code>site</code>, <code>trust</code> ({j(A.TRUST)}), <code>kind</code> ({j(A.SUBNET_KINDS)}), <code>scope</code> ({j(A.SCOPES)}, or blank when not assessed).</dd>
      <dt>vlans[]</dt><dd><code>id</code>, <code>tag</code>, <code>name</code>, <code>subnets[]</code>, <code>description</code>.</dd>
      <dt>hosts[]</dt><dd><code>id</code>, <code>name</code>, <code>address</code>, <code>subnet</code>, <code>kind</code> ({j(A.HOST_KINDS)}), <code>os</code>, <code>services[]</code> (names from servicePorts), <code>owner</code>, <code>criticality</code>, <code>technique</code> (decoys), <code>scope</code> (blank follows the subnet), <code>description</code>.</dd>
      <dt>devices[]</dt><dd><code>id</code>, <code>name</code>, <code>kind</code> ({j(A.DEVICE_KINDS)}), <code>vendor</code>, <code>model</code>, <code>address</code>, <code>site</code>, <code>interfaces[]</code> (subnets), <code>links[]</code> (devices), <code>nsc</code> (a network security control), <code>configReviewed</code> (YYYY-MM-DD), <code>owner</code>, <code>description</code>.</dd>
      <dt>flows[]</dt><dd><code>id</code>, <code>name</code>, <code>data</code>, <code>scoped</code>, <code>from</code> and <code>to</code> (hosts), <code>service</code>, <code>port</code>, <code>encrypted</code>, <code>encryption</code>, <code>purpose</code>.</dd>
      <dt>rules[]</dt><dd>In the order they apply. <code>id</code>, <code>action</code> (allow, deny), <code>source</code> and <code>dest</code> (a VLAN, subnet, site or host ID, or any), <code>port</code> (a number, or *), <code>protocol</code>, <code>device</code> (where it is enforced), <code>justification</code> (business need), <code>approvedBy</code>, <code>description</code>, <code>imported</code> (the tool it came from; a re-import of that device replaces it). A port may be a range: <code>8000-8100</code>.</dd>
      <dt>trust[]</dt><dd>Connections hosts are known to make: <code>id</code>, <code>from</code>, <code>to</code>, <code>protocol</code>, <code>description</code>.</dd>
      <dt>principals[]</dt><dd><code>id</code>, <code>name</code> (the account), <code>kind</code> ({j(A.PRINCIPAL_KINDS)}), <code>privilege</code> ({j(A.PRIVS)}), <code>honey</code>, <code>description</code>.</dd>
      <dt>holdings[]</dt><dd>Where a credential can be taken: <code>id</code>, <code>principal</code>, <code>host</code>, <code>privilege</code>, <code>storage</code>, <code>session</code>.</dd>
      <dt>sessions[]</dt><dd><code>id</code>, <code>name</code>, <code>principals[]</code>, <code>hosts[]</code>, <code>durationMinutes</code>, <code>delegation</code>, <code>description</code>.</dd>
      <dt>sensors[]</dt><dd><code>id</code>, <code>name</code>, <code>kind</code> ({j(A.SENSOR_KINDS)}), <code>description</code>. <b>placements[]</b>: <code>id</code>, <code>name</code>, <code>assignments[]</code> {'{sensor, hosts[], subnets[]}'}.</dd>
      <dt>footholds[]</dt><dd><code>id</code>, <code>name</code>, <code>host</code>, <code>access</code>. <b>objectives[]</b>: <code>id</code>, <code>name</code>, <code>host</code>.</dd>
      <dt>personas[]</dt><dd>Attackers for Sheet 11: <code>id</code>, <code>name</code>, <code>tooling</code> (commodity, custom, living-off-the-land), <code>opsec</code>, <code>patience</code>, <code>greed</code>, <code>decoyAware</code>, <code>harvest</code>, <code>description</code>. <b>decoySets[]</b>: <code>id</code>, <code>name</code>, <code>hosts[]</code>, <code>principals[]</code>. <b>runs[]</b>: saved runs with their settings, seed, register fingerprint and summary.</dd>
      <dt>acceptances[]</dt><dd><code>key</code> (finding key), <code>id</code>, <code>title</code>, <code>sev</code>, <code>owner</code>, <code>reason</code>, <code>expires</code>, <code>date</code>. Written by Accept risk on Sheet 14.</dd>
      <dt>IDs</dt><dd>Capitals, digits, dot, underscore and hyphen. Every reference is by ID.</dd>
    </dl>);
}

export function DataSheet() {
  const { A } = useAA();
  return <KitData schema={<Schema />} title="Choose a Network Atlas register"
    summary={D => A.plural(D.hosts.length, 'host') + ', ' + A.plural(D.subnets.length, 'subnet') + ', ' + A.plural(D.rules.length, 'firewall rule') + ', ' + A.plural(D.principals.length, 'principal')} />;
}
export const RevisionsSheet = () => <KitRevisions n="15" />;
