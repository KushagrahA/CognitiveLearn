#include <iostream>
#include <unordered_map>

int main() {
    int count;
    long long target;
    if (!(std::cin >> count >> target)) return 1;
    std::unordered_map<long long, int> positions;
    for (int i = 0; i < count; ++i) {
        long long value;
        if (!(std::cin >> value)) return 1;
        auto match = positions.find(target - value);
        if (match != positions.end()) {
            std::cout << match->second << ' ' << i << '\n';
            return 0;
        }
        positions.emplace(value, i);
    }
    std::cout << "NONE\n";
}
