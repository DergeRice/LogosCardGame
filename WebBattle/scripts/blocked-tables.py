"""Exact table odds for the minimal playable signatures in hand-balance.ts (v0.9.279)."""
from functools import lru_cache
from math import comb

# Verb, BE, BE complements, count nouns, determiners, other cards.
stock = (6, 6, 20, 8, 10, 25)

@lru_cache(None)
def blocked(seats, size, remaining):
    if not seats:
        return 1
    v,b,x,c,d,o = remaining
    # No verb or BE. Pool all non-verbs when no more seats remain.
    if seats == 1:
        ways = comb(x+c+d+o, size)
        for i in range(1, min(b,size)+1):
            n = size-i
            ways += comb(b,i)*(comb(c+o,n)+comb(d+o,n)-comb(o,n))
        return ways
    total=0
    for i in range(min(size,b)+1):
        for j in range(min(size-i,x)+1 if not i else 1):
            for k in range(min(size-i-j,c)+1):
                for l in range(min(size-i-j-k,d)+1 if not i*k else 1):
                    m=size-i-j-k-l
                    if m>o: continue
                    ways=comb(b,i)*comb(x,j)*comb(c,k)*comb(d,l)*comb(o,m)
                    total+=ways*blocked(seats-1,size,(v,b-i,x-j,c-k,d-l,o-m))
    return total

for size in (5,6):
    odds=[1]
    denominator=1
    for n in range(1,5):
        denominator*=comb(sum(stock)-(n-1)*size,size)
        odds.append(blocked(n,size,stock)/denominator)
        if n in (1,2,4):
            any_blocked=sum((-1)**(k+1)*comb(n,k)*odds[k] for k in range(1,n+1))
            print(size,n,'any',100*any_blocked,'all',100*odds[n])
