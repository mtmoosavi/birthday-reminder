"""Run with Python 3.12+: python scripts/drive_backup_capacity.py [--seed 20261125]."""

import argparse
from dataclasses import dataclass, replace
from math import ceil
from random import Random


@dataclass(frozen=True)
class Scenario:
    name: str
    mau: float
    connected: float
    active: float
    dirty: float
    new_device: float
    other_restore: float
    failure: float
    retries: tuple
    unresolved: float
    lost_payload: float
    mix: tuple
    sizes: tuple
    evening: float


OPT = Scenario("Optimistic", .25, .15, .25, .25, .01, .001, .05,
               (.20, .70, .09, .01), .10, .10, (.70, .28, .02), (.2, 8, 80), .35)
BASE = Scenario("Expected", .40, .30, .35, .45, .02, .005, .20,
                (.10, .60, .25, .05), .20, .25, (.45, .45, .10), (.5, 20, 160), .60)
HIGH = Scenario("Pessimistic", .60, .55, .55, .65, .04, .01, .45,
                (.05, .35, .35, .25), .35, .50, (.25, .50, .25), (2, 60, 400), .80)

POPULATIONS = (1_000, 10_000, 100_000, 1_000_000, 10_000_000)
CHUNK_MIB = 8
FIRST = .02
MISS = .05
NEW_DEVICE_RESTORE = .75
RESTORE_RETRY = .10
UI_CHECKS = 2
EGRESS_MIB = 1024 ** 2
ALLOW = (20_000_000, 7_000_000, 4_000_000, 1_000_000)
PRICE = (.10, .20, .25, .50)


def attempt_probability(scenario, frequency):
    edit = scenario.active * scenario.dirty
    if frequency == "daily":
        return 1
    if frequency == "weekly":
        return 1 / 7
    if frequency == "changed":
        return edit
    if frequency == "dirty-weekly":
        return (1 - (1 - edit) ** 7) / 7
    raise ValueError(frequency)


def demand(total, scenario, frequency, retention, chunk_bound):
    connected = total * scenario.mau * scenario.connected
    jobs = connected * attempt_probability(scenario, frequency)
    failed = jobs * scenario.failure
    success = jobs - failed * scenario.unresolved
    retries = failed * sum(count * share for count, share in enumerate(scenario.retries))
    size = sum(weight * mib for weight, mib in zip(scenario.mix, scenario.sizes))
    puts = sum(weight * ceil(mib / CHUNK_MIB)
               for weight, mib in zip(scenario.mix, scenario.sizes))
    new_devices = connected * scenario.new_device / 30
    restores = new_devices * NEW_DEVICE_RESTORE + connected * scenario.other_restore / 30
    downloads = restores * (1 + RESTORE_RETRY)
    checks = UI_CHECKS * restores
    discovery = FIRST + (1 - FIRST) * MISS
    mutations = jobs + retries * 2 + success * (retention > 1)
    mutations += chunk_bound * (success + (failed + retries) * scenario.lost_payload) * puts
    units = (jobs * discovery + checks) * 100 + (success + FIRST * jobs) * 5
    units += 50 * mutations + 200 * downloads
    buckets = (success + FIRST * jobs + downloads,
               success * (1 + (retention > 1) + chunk_bound) + failed * chunk_bound,
               discovery * jobs + checks, 0)
    cost = sum(max(0, count - allowance) * price / 1000
               for count, allowance, price in zip(buckets, ALLOW, PRICE))
    upload = (success + (failed + retries) * scenario.lost_payload) * size
    egress = downloads * size
    backup_units = units - checks * 100 - downloads * 200
    return dict(connected=connected, jobs=jobs, success=success, retries=retries,
                size=size, puts=puts, restores=restores, new_devices=new_devices,
                upload=upload, egress=egress, units=units, buckets=buckets, cost=cost,
                backup_unit=backup_units / jobs)


def busiest(rng, jobs, restores, backup_unit, pattern, evening, connected):
    weights = [1.0] * 1440
    extra_jobs, extra_restores, window = 0, 0, 1
    if pattern == "evening":
        weights = [(1 - evening) / 1200] * 1200 + [evening / 240] * 240
    if pattern == "update":
        extra_jobs, extra_restores, window = .15 * jobs, .01 * connected, 10
    if pattern == "reconnect":
        extra_jobs, extra_restores, window = .30 * jobs, .30 * restores, 5
    weights = [weight / sum(weights) for weight in weights]

    def distribute(count, probabilities):
        remaining, mass = round(count), 1.0
        for probability in probabilities[:-1]:
            sample = rng.binomialvariate(remaining, min(1, probability / mass))
            yield sample
            remaining -= sample
            mass -= probability
        yield remaining

    normal_jobs = list(distribute(jobs, weights))
    normal_restores = list(distribute(restores, weights))
    for index, sample in enumerate(distribute(extra_jobs, [1 / window] * window)):
        normal_jobs[index] += sample
    for index, sample in enumerate(distribute(extra_restores, [1 / window] * window)):
        normal_restores[index] += sample
    return max(jobs_at_minute * backup_unit + restores_at_minute * 420
               for jobs_at_minute, restores_at_minute in zip(normal_jobs, normal_restores))


def grid(headers, rows):
    print("| " + " | ".join(headers) + " |")
    print("|" + "|".join("---" for header in headers) + "|")
    for row in rows:
        print("| " + " | ".join(str(value) for value in row) + " |")
    print()


def main(seed):
    rng = Random(seed)
    print(f"# Drive capacity simulation results\n\nPython random seed: {seed}. "
          "Expected values rounded for display; 30-day months.\n")
    print("## Expected scenario, two snapshots\n")
    rows = []
    for total in POPULATIONS:
        for frequency in ("changed", "dirty-weekly", "weekly", "daily"):
            model = demand(total, BASE, frequency, 2, 0)
            rows.append((f"{total:,}", f"{model['connected']:,.0f}", frequency,
                         f"{model['jobs']:,.1f}", f"{model['success']:,.1f} / {30 * model['success']:,.0f}",
                         f"{model['new_devices']:,.1f} / {30 * model['new_devices']:,.0f}",
                         f"{model['restores']:,.1f} / {30 * model['restores']:,.0f}",
                         f"{model['upload']/1024:,.2f} / {30 * model['upload']/1024:,.2f}",
                         f"{model['egress']/1024:,.3f} / {30 * model['egress']/1024:,.3f}",
                         f"{model['units']:,.0f} / {30 * model['units']:,.0f}"))
    grid(("Total", "Connected MAU", "Schedule", "Due/day", "Verified/day / month",
          "New devices/day / month", "Restore starts/day / month", "Up GiB/day / month",
          "Down GiB/day / month", "Quota units/day / month"), rows)

    print("## Scenario and retention comparison at 10 million total\n")
    rows = []
    for scenario in (OPT, BASE, HIGH):
        for retention in (1, 2, 7):
            low = demand(10_000_000, scenario, "changed", retention, 0)
            high = demand(10_000_000, scenario, "changed", retention, 1)
            volume = " / ".join(f"{low['buckets'][index]:,.0f}" for index in range(4))
            rows.append((scenario.name, retention, f"{low['success']:,.0f}",
                         f"{low['restores']:,.0f}", f"{low['size'] * retention:.1f}",
                         f"{low['size'] * (retention + 1):.1f}",
                         f"{low['upload']/1024:,.1f}", f"{low['egress']/1024:,.1f}",
                         f"{low['units']:,.0f}–{high['units']:,.0f}", volume,
                         f"{high['cost']*30:,.2f}"))
    grid(("Scenario", "Keep", "Verified/day", "Restores/day", "MiB/account",
          "MiB with candidate", "Up GiB/day", "Down GiB/day", "Quota units/day range",
          "Estimated successful HTTP/day L/M/+/P", "Scaled stress USD/30d"), rows)

    print("## Peak minutes: median and p95 of daily maximum across 60 draws\n")
    print("Upload puts charged at the high quota bound; two snapshots. "
          "Counts are offered load, with no simulated server throttling.\n")
    rows = []
    cases = [(n, BASE, "changed") for n in POPULATIONS]
    cases += [(10_000_000, scenario, "changed") for scenario in (OPT, HIGH)]
    cases += [(10_000_000, scenario, "daily") for scenario in (BASE, HIGH)]
    for total, scenario, frequency in cases:
        model = demand(total, scenario, frequency, 2, 1)
        row = [f"{total:,}", scenario.name, frequency]
        for pattern in ("uniform", "evening", "update", "reconnect"):
            peaks = sorted(busiest(rng, model["jobs"], model["restores"],
                                   model["backup_unit"], pattern, scenario.evening, model["connected"])
                           for sample in range(60))
            row.append(f"{peaks[29]:,.0f} / {peaks[56]:,.0f} ({peaks[56]/10000:.1f}%)")
        rows.append(row)
    grid(("Total", "Scenario", "Schedule", "Uniform", "Evening", "Update", "Reconnect"), rows)

    print("## One-at-a-time sensitivity at 10 million total\n")
    rows = []
    for label, scenario in [
        ("Baseline", BASE), ("Half size", replace(BASE, sizes=tuple(mib/2 for mib in BASE.sizes))),
        ("Double size", replace(BASE, sizes=tuple(mib*2 for mib in BASE.sizes))),
        ("15% connected", replace(BASE, connected=.15)), ("60% connected", replace(BASE, connected=.60)),
        ("5% first failure", replace(BASE, failure=.05)), ("45% first failure", replace(BASE, failure=.45)),
        ("35% in evening", replace(BASE, evening=.35)), ("85% in evening", replace(BASE, evening=.85)),
    ]:
        model = demand(10_000_000, scenario, "changed", 2, 1)
        peaks = sorted(busiest(rng, model["jobs"], model["restores"],
                               model["backup_unit"], "evening", scenario.evening, model["connected"])
                       for sample in range(60))
        rows.append((label, f"{model['size']*2:.1f}", f"{model['upload']/1024:,.1f}",
                     f"{model['egress']/1024:,.1f}", f"{model['units']:,.0f}", f"{peaks[56]:,.0f}"))
    grid(("Assumption", "MiB/account", "Up GiB/day", "Down GiB/day",
          "Units/day high", "Evening p95"), rows)

    print("## Future Scaled pricing stress (30 identical days)\n")
    rows = []
    for scenario in (BASE, HIGH):
        for frequency in ("changed", "daily"):
            model = demand(10_000_000, scenario, frequency, 2, 1)
            buckets = model["buckets"]
            rows.append((scenario.name, frequency, f"{model['egress']/EGRESS_MIB:.3f}",
                         f"{buckets[1]:,.0f}", f"{30*model['cost']:,.2f}",
                         f"{30*demand(10_000_000, scenario, frequency, 2, 0)['cost']:,.2f}"))
    grid(("Scenario", "Schedule", "Drive egress TiB/day", "Medium 2xx/day high",
          "Scaled high USD/30d", "Scaled one upload 2xx USD/30d"), rows)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--seed", type=int, default=20261125)
    main(parser.parse_args().seed)
