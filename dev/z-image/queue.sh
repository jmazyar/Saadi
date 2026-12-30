#!/bin/bash
# queue.sh    paints one after the other what stands in out/queue.txt (one ID in each line; more can be added while it runs) and stops when the list is empty.
cd "$(dirname "$0")"
while id=$(head -1 out/queue.txt) && [ -n "$id" ]; do sed -i 1d out/queue.txt; ./paint.sh "$id"; done
