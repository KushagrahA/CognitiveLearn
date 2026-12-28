// Author-only differential test program, compiled and run by the isolated local
// judge.
#include <algorithm>
#include <functional>
#include <iostream>
#include <map>
#include <numeric>
#include <queue>
#include <set>
#include <sstream>
#include <string>
#include <vector>
using namespace std;
using V = vector<int>;
string yes(bool v) { return v ? "YES" : "NO"; }
template <class T> string show(T a) {
  stringstream out;
  if (a.empty())
    return "EMPTY";
  for (auto x : a)
    out << x << " ";
  return out.str();
}
string solve(string k, istream &in) {
  char c = k[0];
  int id = k[2] - '0';
  if (c == 'S' || k == "R03" || k == "R05" || k == "D06" || k == "K03" ||
      k == "K04" || k == "K08") {
    string a, b;
    in >> a >> b;
    if (a == "_")
      a.clear();
    if (b == "_")
      b.clear();
    if (c == 'K') {
      string stack, op = "([{ABC", cl = ")]}abc";
      for (char x : a) {
        if (op.find(x) != string::npos)
          stack += x;
        else if (stack.empty() || cl.find(x) != op.find(stack.back()))
          return "NO";
        else
          stack.pop_back();
      }
      return yes(stack.empty());
    }
    if (k == "R05") {
      if (a.empty())
        return "_";
      sort(a.begin(), a.end());
      string out;
      do {
        out += a + " ";
      } while (next_permutation(a.begin(), a.end()));
      return out;
    }
    int n = a.size(), m = b.size();
    if (k == "D06") {
      vector<V> d(n + 1, V(m + 1));
      for (int i = 0; i <= n; i++)
        for (int j = 0; j <= m; j++)
          d[i][j] = !i || !j ? i + j
                             : min({d[i - 1][j] + 1, d[i][j - 1] + 1,
                                    d[i - 1][j - 1] + (a[i - 1] != b[j - 1])});
      return to_string(d[n][m]);
    }
    if (k == "R03" || id == 1)
      return n ? string(a.rbegin(), a.rend()) : "_";
    if (id == 2)
      return to_string(count_if(a.begin(), a.end(), [](char x) {
        return string("aeiouAEIOU").find(x) != string::npos;
      }));
    if (id == 3 || id == 7)
      return yes(equal(a.begin(), a.end(), a.rbegin()));
    V counts(128);
    for (char x : b)
      counts[x]++;
    if (id == 4 || id == 8) {
      for (char x : a)
        counts[x]--;
      return yes(
          all_of(counts.begin(), counts.end(), [](int x) { return x == 0; }));
    }
    if (id == 5) {
      int best = 0, l = 0;
      for (int i = 0; i < n; i++) {
        l = max(l, counts[a[i]]);
        counts[a[i]] = i + 1;
        best = max(best, i - l + 1);
      }
      return to_string(best);
    }
    if (!m)
      return "0";
    int best = n + 1;
    for (int i = 0, l = 0; i < n; i++) {
      if (counts[a[i]]-- > 0)
        m--;
      while (!m) {
        best = min(best, i - l + 1);
        if (++counts[a[l++]] > 0)
          m++;
      }
    }
    return to_string(best > n ? -1 : best);
  }
  int n;
  in >> n;
  if (k == "A04" || k == "A05" || k == "A08") {
    long long target;
    in >> target;
    vector<long long> values(n);
    for (auto &v : values) in >> v;
    for (int i=0; i<n; ++i)
      for (int j=i+1; j<n; ++j)
        if ((id == 5 ? abs(values[i]-values[j]) : values[i]+values[j]) == target)
          return to_string(i)+" "+to_string(j);
    return "NONE";
  }
  if (c == 'T') {
    vector<string> items(n);
    for (auto &s : items)
      in >> s;
    if (!n)
      return id == 5 ? "YES" : id == 4 || id == 8 ? "EMPTY" : "0";
    V left(n, -1), right(n, -1), order, sums, level(n);
    int leaves = 0;
    for (int i = 0, p = 1; i < n; i++)
      if (items[i] != "null") {
        if (p < n && items[p] != "null")
          left[i] = p, level[p] = level[i] + 1;
        ++p;
        if (p < n && items[p] != "null")
          right[i] = p, level[p] = level[i] + 1;
        ++p;
        if (left[i] < 0 && right[i] < 0)
          leaves++;
        if (sums.size() <= level[i])
          sums.push_back(0);
        order.push_back(stoi(items[i]));
        sums[level[i]] += order.back();
      }
    int diameter = 0;
    bool ok = true;
    function<int(int, int, int)> walk = [&](int i, int lo, int hi) {
      if (i < 0)
        return 0;
      int x = stoi(items[i]);
      if (x <= lo || x >= hi)
        ok = false;
      int a = walk(left[i], lo, x), b = walk(right[i], x, hi);
      diameter = max(diameter, a + b);
      return 1 + max(a, b);
    };
    int height = walk(0, -1001, 1001);
    if (id == 4)
      return show(order);
    if (id == 8)
      return show(sums);
    if (id == 5)
      return yes(ok);
    return to_string(id == 1   ? int(order.size())
                     : id == 2 ? leaves
                     : id == 3 ? height
                     : id == 6 ? diameter
                               : int(order.size()) - leaves);
  }
  if (c == 'G') {
    int m, s = 0, t = 0;
    in >> m;
    if (id == 3 || id == 4 || id == 7 || id == 8)
      in >> s;
    if (id == 3 || id == 4 || id == 8)
      in >> t;
    vector<V> g(n);
    V deg(n), out;
    for (int i = 0, u, v; i < m; i++) {
      in >> u >> v;
      g[u].push_back(v);
      deg[v]++;
      if (id != 6)
        g[v].push_back(u);
    }
    if (id <= 2) {
      for (auto &r : g) {
        out.push_back(r.size());
        sort(r.begin(), r.end());
        if (id == 1)
          out.insert(out.end(), r.begin(), r.end());
      }
      return show(out);
    }
    if (id == 6) {
      set<int> ready;
      for (int i = 0; i < n; i++)
        if (!deg[i])
          ready.insert(i);
      while (ready.size()) {
        int x = *ready.begin();
        ready.erase(x);
        out.push_back(x);
        for (int y : g[x])
          if (!--deg[y])
            ready.insert(y);
      }
      return out.size() == n ? show(out) : "CYCLE";
    }
    V d(n, -1);
    int components = 0;
    for (int i = 0; i < (id == 5 ? n : 1); i++) {
      int start = id == 5 ? i : s;
      if (d[start] >= 0)
        continue;
      components++;
      queue<int> q;
      q.push(start);
      d[start] = 0;
      while (q.size()) {
        int x = q.front();
        q.pop();
        for (int y : g[x])
          if (d[y] < 0)
            d[y] = d[x] + 1, q.push(y);
      }
    }
    if (id == 3)
      return yes(d[t] >= 0);
    return to_string(id == 5   ? components
                     : id == 7 ? n - int(count(d.begin(), d.end(), -1))
                               : d[t]);
  }
  if (c == 'R' && id != 1) {
    if (id == 2 || id == 7) {
      int ans = 0;
      do {
        ans += id == 2 ? n % 10 : 1;
        n /= 10;
      } while (n);
      return to_string(ans);
    }
    if (id == 4) {
      set<string> sets;
      for (int mask = 0; mask < (1 << n); mask++) {
        string r;
        for (int i = 0; i < n; i++)
          if (mask >> i & 1) {
            if (r.size())
              r += ",";
            r += to_string(i + 1);
          }
        sets.insert(r.empty() ? "_" : r);
      }
      return show(sets);
    }
    if (id == 8) {
      int t;
      in >> t;
      V dp(n + 1);
      dp[0] = 1;
      for (int i = 1; i <= n; i++)
        for (int j = i; j; j--)
          dp[j] += dp[j - 1];
      return to_string(dp[t]);
    }
    int ans = 0;
    function<void(int, int, int, int)> dfs = [&](int r, int col, int a, int b) {
      if (r == n) {
        ans++;
        return;
      }
      for (int x = 1; x < (1 << n); x *= 2)
        if (!((a | b | col) & x))
          dfs(r + 1, col | x, (a | x) << 1, (b | x) >> 1);
    };
    dfs(0, 0, 0, 0);
    return to_string(ans);
  }
  if (k == "D01" || k == "D02" || k == "D07") {
    V dp(max(2, n + 1), 1);
    dp[0] = id != 1;
    for (int i = 2; i <= n; i++)
      dp[i] = dp[i - 1] + dp[i - 2];
    return to_string(dp[n]);
  }
  if (k == "B05") {
    vector<pair<int, int>> intervals(n);
    for (auto &p : intervals)
      in >> p.first >> p.second;
    sort(intervals.begin(), intervals.end());
    V r;
    for (auto [x, y] : intervals)
      if (r.empty() || r.back() < x) {
        r.push_back(x);
        r.push_back(y);
      } else
        r.back() = max(r.back(), y);
    return show(r);
  }
  int t = -1;
  if ((c == 'B' && id != 3 && id != 6) ||
      (c == 'L' && (id == 2 || id == 3 || id == 6 || id == 7)) ||
      (c == 'Q' && id != 1 && id != 5 && id != 7) || k == "R01" || k == "D05")
    in >> t;
  V a(n);
  for (int &x : a)
    in >> x;
  if (k == "A04" || k == "A05" || k == "A08")
    return "unused";
  if (k == "A01" || k == "A07") {
    sort(a.begin(), a.end());
    return to_string(id == 1 ? a.back() : a.front());
  }
  if (k == "A03")
    return yes(is_sorted(a.begin(), a.end()));
  if (k == "A06") {
    int sum = 0, l = 0, r = 0;
    for (int i = 0, j = n - 1; i <= j;) {
      if (a[i] < a[j])
        l = max(l, a[i]), sum += l - a[i++];
      else
        r = max(r, a[j]), sum += r - a[j--];
    }
    return to_string(sum);
  }
  if (k == "A02" || k == "L04" || k == "L08" || k == "K02") {
    reverse(a.begin(), a.end());
    return show(a);
  }
  if (k == "L01")
    return to_string(n);
  if (k == "L02" || k == "B01") {
    for (int i = 0; i < n; i++)
      if (a[i] == t)
        return to_string(i);
    return "-1";
  }
  if (k == "L03") {
    a.insert(a.begin(), t);
    return show(a);
  }
  if (k == "L05") {
    in >> t;
    V visited(n);
    int i = n ? 0 : -1;
    while (i >= 0 && !visited[i]) {
      visited[i] = 1;
      i = i + 1 == n ? t : i + 1;
    }
    return yes(i >= 0);
  }
  if (k == "L06") {
    for (int i = 0; i + t <= n; i += t)
      reverse(a.begin() + i, a.begin() + i + t);
    return show(a);
  }
  if (k == "L07")
    return to_string(count(a.begin(), a.end(), t));
  if (k == "K05") {
    V r(n, -1), s;
    for (int i = n - 1; i >= 0; i--) {
      while (s.size() && s.back() <= a[i])
        s.pop_back();
      if (s.size())
        r[i] = s.back();
      s.push_back(a[i]);
    }
    return show(r);
  }
  if (k == "K06") {
    V s;
    int best = 0;
    a.push_back(0);
    for (int i = 0; i <= n; i++) {
      while (s.size() && a[s.back()] >= a[i]) {
        int h = a[s.back()];
        s.pop_back();
        best = max(best, h * (i - (s.empty() ? -1 : s.back()) - 1));
      }
      s.push_back(i);
    }
    return to_string(best);
  }
  if (k == "Q02") {
    a.resize(min(n, t));
    return show(a);
  }
  if (k == "Q03") {
    if (n)
      rotate(a.begin(), a.begin() + t % n, a.end());
    return show(a);
  }
  if (k == "Q06") {
    V out;
    multiset<int> s;
    for (int i = 0; i < n; i++) {
      s.insert(a[i]);
      if (i >= t)
        s.erase(s.find(a[i - t]));
      if (i >= t - 1)
        out.push_back(*s.rbegin());
    }
    return show(out);
  }
  if (c == 'K' || c == 'Q') {
    deque<int> q;
    vector<string> out;
    for (int x : a) {
      if (x) {
        if (int(q.size()) == t) {
          if (id == 4)
            continue;
          q.pop_front();
        }
        q.push_back(x);
      } else if (q.empty())
        out.push_back("EMPTY");
      else if (c == 'K') {
        out.push_back(to_string(q.back()));
        q.pop_back();
      } else {
        out.push_back(to_string(q.front()));
        q.pop_front();
      }
    }
    return show(out);
  }
  if (c == 'B') {
    if (id == 3) {
      if (n)
        rotate(upper_bound(a.begin(), a.end() - 1, a.back()), a.end() - 1,
               a.end());
      return show(a);
    }
    if (id == 6) {
      int ans = 0;
      for (int i = 1; i < n; i++)
        for (int j = i; j && a[j] < a[j - 1]; j--)
          swap(a[j], a[j - 1]), ans++;
      return to_string(ans);
    }
    int l = lower_bound(a.begin(), a.end(), t) - a.begin(),
        r = upper_bound(a.begin(), a.end(), t) - a.begin();
    if (id == 8)
      return to_string(r - l);
    string ans = to_string(l == r ? -1 : l);
    if (id == 4)
      ans += " " + to_string(l == r ? -1 : r - 1);
    return ans;
  }
  if (k == "R01")
    return to_string(accumulate(a.begin(), a.begin() + t, 0));
  if (k == "D05") {
    V d(t + 1, 1001);
    d[0] = 0;
    for (int i = 1; i <= t; i++)
      for (int x : a)
        if (x <= i)
          d[i] = min(d[i], 1 + d[i - x]);
    return to_string(d[t] > 1000 ? -1 : d[t]);
  }
  V d(n + 2);
  if (id == 3)
    for (int i = 2; i <= n; i++)
      d[i] = min(d[i - 1] + a[i - 1], d[i - 2] + a[i - 2]);
  else
    for (int i = 1; i <= n; i++)
      d[i] = max(d[i - 1], a[i - 1] + (i == 1 ? 0 : d[i - 2]));
  return to_string(d[n]);
}
int main() {
  string k, line;
  while (cin >> k) {
    getline(cin, line);
    istringstream row(line);
    cout << solve(k, row) << "\n";
  }
}
