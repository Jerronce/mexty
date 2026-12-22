console.error('Direct deployment is disabled: the repository does not contain the full live Mexty Hosting configuration or runtime asset.');
console.error('Stage a local overlay with authenticated live evidence, then independently validate release and rollback before any promotion.');
process.exitCode = 1;
