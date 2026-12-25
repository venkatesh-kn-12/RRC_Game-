#include "../hardware/controller.hpp"
#include <cassert>
int main() {
    BenchGate g;
    auto fresh = Sample{0, 250, true};
    auto full = Demand{1, 1};
    assert(g.filter(300, fresh, full, false, true).drive == 0);
    g.armed = true;
    assert(g.filter(300, fresh, full, false, true).drive == .1f);
    assert(g.filter(390, fresh, full, false, true).drive == 0);
    assert(!g.armed);
    g.armed = true;
    assert(g.filter(300, fresh, full, true, true).drive == 0);
    g.armed = true;
    assert(g.filter(300, fresh, full, false, false).drive == 0);
    return 0;
}
