import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://goyfxnwurgundhlebbld.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdveWZ4bnd1cmd1bmRobGViYmxkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTY1NTMxNjQsImV4cCI6MjA3MjEyOTE2NH0.Br3gyoCxTY-Vhe6YMYG8ZKFf8zQ82wSMFE3Vddjyy10';

if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error('Supabase URL and anon key are required.');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
