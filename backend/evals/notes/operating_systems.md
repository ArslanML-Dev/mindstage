B.Tech CSE, Operating Systems: Unit 2 and Unit 3 class notes

1. Program and process
A program is a passive file on disk. A process is a program in execution, with its own program counter, stack, data section and heap. The heap holds memory asked for at run time and the stack holds function parameters, return addresses and local variables. A process moves between five states: new, ready, running, waiting and terminated. Only one process can be running on one core at a time, but many can be ready or waiting. A process goes from running to waiting when it asks for input or output, and from running to ready when an interrupt takes the CPU away.

2. Process control block and context switch
The operating system keeps one process control block, or PCB, for each process. It stores the process state, process number, program counter, CPU registers, memory limits, list of open files and scheduling information. When the CPU moves from one process to another, the kernel saves the state of the old process in its PCB and loads the saved state of the new one. This is a context switch. The time it takes is pure overhead, because no user work is done meanwhile. On the lab machines we measured about 4 microseconds for one context switch.

3. Threads
A thread is the basic unit of CPU use. Threads of one process share its code, data and open files, but each has its own thread id, program counter, registers and stack. Creating a thread is cheaper than creating a process because the memory is shared. In the many-to-one model, many user threads map to one kernel thread, so one blocking call stops them all. In the one-to-one model each user thread has a kernel thread; Linux and Windows use this. The many-to-many model maps many user threads to an equal or smaller number of kernel threads.

4. Schedulers and scheduling criteria
The long-term scheduler decides which jobs come into memory and controls the degree of multiprogramming. The short-term scheduler picks the next ready process for the CPU and runs very often, so it must be fast. The medium-term scheduler swaps processes out and in. We compare algorithms with five measures: CPU utilisation, throughput, turnaround time, waiting time and response time. Turnaround time is completion time minus arrival time. Waiting time is turnaround time minus burst time. Response time is the time from the request to the first response, not to the full output.

5. First come first served and shortest job first
First come first served, FCFS, is non-preemptive and uses a simple queue. Its weakness is the convoy effect: short processes wait behind one long process. In our example with burst times 24, 3 and 3 milliseconds, the average waiting time is 17 milliseconds when the long job comes first and 3 milliseconds when it comes last. Shortest job first, SJF, gives the smallest average waiting time of all algorithms for a given set of processes. Its difficulty is that the next CPU burst is not known, so it is predicted by exponential averaging of earlier bursts. The preemptive form of SJF is called shortest remaining time first.

6. Priority scheduling and round robin
In priority scheduling the CPU goes to the process with the highest priority; in this course a smaller number means a higher priority. Its problem is starvation: a low-priority process may never run. The cure is ageing, which slowly raises the priority of a process that has waited for long. Round robin gives each process a small time quantum, usually 10 to 100 milliseconds, and then moves it to the end of the ready queue. If the quantum is very large, round robin behaves like FCFS. If it is very small, most of the time goes into context switches. A rule of thumb is that 80 percent of CPU bursts should be shorter than the quantum.

7. Multilevel queues
A multilevel queue divides the ready queue into separate queues, for example foreground interactive processes and background batch processes, each with its own algorithm. A process stays in its queue for ever. A multilevel feedback queue lets a process move: one that uses too much CPU time goes down to a lower queue, and one that waits too long goes up, which prevents starvation. In the class example the three queues have a quantum of 8 milliseconds, a quantum of 16 milliseconds and FCFS.

8. The critical section problem
When several processes change the same data and the result depends on the order in which they run, we have a race condition. The part of the code that touches shared data is the critical section. A correct solution must meet three requirements: mutual exclusion, progress and bounded waiting. Bounded waiting means there is a limit on how many times others can enter after a process has asked to enter. Peterson's solution works for two processes and uses two shared variables, turn and flag. It may fail on modern processors because they reorder instructions.

9. Semaphores and mutex
A mutex is a lock with two operations, acquire and release, and only the thread that locked it should unlock it. A semaphore is an integer that is changed only by the atomic operations wait and signal, which Dijkstra called P and V. A binary semaphore is 0 or 1. A counting semaphore can have any value and is used to control a resource with several copies. A lock that keeps a process looping while it waits is a spinlock; this busy waiting wastes CPU but avoids a context switch, so it is good for very short waits. In the bounded buffer problem we use three semaphores: mutex set to 1, empty set to n and full set to 0.

10. Classic problems
In the readers-writers problem many readers may read together, but a writer needs the data alone. In the dining philosophers problem five philosophers share five chopsticks and each needs two to eat. If all pick up the left chopstick at the same time, nobody can go on. Remedies are to allow at most four philosophers at the table, to pick up both chopsticks only when both are free, or to let odd philosophers pick up the left one first and even philosophers the right one first.

11. Deadlock: the four conditions
A deadlock is a set of processes in which each waits for something that another in the set holds. It can happen only if four conditions hold together: mutual exclusion, hold and wait, no preemption and circular wait. In a resource allocation graph an edge from a process to a resource is a request and an edge from a resource to a process is an assignment. If the graph has no cycle there is no deadlock. If it has a cycle and every resource type has a single instance, there is a deadlock; with several instances a cycle only means that a deadlock is possible.

12. Deadlock prevention, avoidance and recovery
Prevention makes sure that at least one of the four conditions cannot hold. For example, circular wait is prevented by numbering all resource types and asking for them only in increasing order. Avoidance needs to know in advance how much each process may ask for. The banker's algorithm, by Dijkstra, grants a request only if the system stays in a safe state, that is, if there is some order in which every process can finish. Need equals Max minus Allocation. An unsafe state is not always a deadlock, but it may lead to one. For m resource types and n processes the safety check takes about m times n squared operations. To recover, the system stops processes one by one or takes resources away from them. Most systems, including Linux and Windows, ignore deadlocks; this is called the ostrich approach.

13. Paging
Paging divides physical memory into fixed-size frames and logical memory into pages of the same size. A page table gives the frame for each page. Paging has no external fragmentation, but the last page of a process may be partly empty, which is internal fragmentation. The logical address is split into page number and offset. The translation look-aside buffer, TLB, is a small fast cache of page table entries. In our problem memory access takes 100 nanoseconds, the TLB search takes 20 nanoseconds and the hit ratio is 80 percent, so the effective access time is 140 nanoseconds.

14. Segmentation
Segmentation divides a program the way a programmer sees it: main program, functions, stack, symbol table. Segments have different lengths, and the segment table keeps a base and a limit for each. If the offset is larger than the limit, the hardware raises a trap. Segmentation suffers from external fragmentation, because holes of different sizes are left between segments.

15. Virtual memory and page replacement
Demand paging loads a page only when it is needed. If the page is not in memory, a page fault occurs: the system finds the page on disk, reads it into a free frame, updates the page table and restarts the instruction. If no frame is free, a page is replaced. FIFO replaces the oldest page and can show Belady's anomaly, where more frames give more page faults. The optimal algorithm replaces the page that will not be used for the longest time; it cannot be built, because the future is unknown, so it is used only for comparison. LRU replaces the page not used for the longest time in the past. For the class reference string with three frames we counted 15 faults for FIFO, 12 for LRU and 9 for optimal.

16. Thrashing
When a process does not have enough frames it faults again and again and spends more time paging than running. This is thrashing. CPU utilisation falls, the long-term scheduler thinks it should bring in more processes, and things get worse. The working set model gives each process enough frames for the pages it used in the last delta references. Another way is to watch the page fault rate: if it is too high give the process more frames, and if it is too low take some away.

17. Course details
Assignment 2 covers scheduling and the banker's algorithm and is due on 11 January. It counts for 10 marks out of the 30 internal marks. The sessional exam has seven questions, of which you answer five.
