# backend/app/utils.py
from datetime import date, timedelta

def add_months(d, months):
    year = d.year + (d.month - 1 + months) // 12
    month = (d.month - 1 + months) % 12 + 1
    return date(year, month, 1)

def months_between(start: date, end: date):
    # yields YYYY-MM strings for month start dates inclusive
    cur = date(start.year, start.month, 1)
    last = date(end.year, end.month, 1)
    result = []
    while cur <= last:
        result.append(f"{cur.year:04d}-{cur.month:02d}")
        cur = add_months(cur, 1)
    return result

def quarter_periods_between(start: date, end: date):
    # return quarter keys like '2025-Q1' for quarters covering start..end
    def quarter_of(d):
        q = (d.month - 1) // 3 + 1
        return d.year, q
    periods = set()
    cur = date(start.year, start.month, 1)
    while cur <= end:
        y, q = quarter_of(cur)
        periods.add(f"{y}-Q{q}")
        cur = add_months(cur, 3)
    return sorted(periods)
