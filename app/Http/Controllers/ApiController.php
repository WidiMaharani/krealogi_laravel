<?php

namespace App\Http\Controllers;

use App\Support\ApiError;
use Carbon\Carbon;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

class ApiController extends Controller
{
    private const STAGES = ['pending', 'waiting_payment', 'paid', 'consult', 'process', 'done', 'cancelled'];
    private const DEFAULT_DUE = ['waiting_payment' => 7, 'consult' => 3, 'process' => 14];
    private const SLOTS = ['09:00', '10:00', '11:00', '13:00', '14:00', '15:00', '16:00'];
    private const TZ = 'Asia/Jakarta';

    public function handle(Request $request): JsonResponse
    {
        try {
            $route = (string) $request->query('r', '');
            $method = $request->method();

            return match ($route) {
                'auth' => $this->auth($request, $method),
                'services' => $this->services($request, $method),
                'build' => $this->build($request, $method),
                'appointments' => $this->appointments($request, $method),
                'availability' => $this->availability($request, $method),
                'users' => $this->users($request, $method),
                default => throw new ApiError('Rute tidak ditemukan.', 404),
            };
        } catch (ApiError $e) {
            return response()->json(['error' => $e->getMessage()], $e->getCode() ?: 400);
        } catch (QueryException $e) {
            return response()->json(['error' => 'Kesalahan database. Pastikan MySQL berjalan dan migrasi sudah dijalankan.'], 500);
        } catch (\Throwable $e) {
            return response()->json(['error' => 'Kesalahan server: '.$e->getMessage()], 500);
        }
    }

    /* ---------- Bantuan umum ---------- */

    private function ok(array $data, int $status = 200): JsonResponse
    {
        return response()->json($data, $status);
    }

    private function user(): ?array
    {
        return session('user');
    }

    private function requireLogin(): array
    {
        $user = $this->user();
        if (!$user) {
            throw new ApiError('Silakan login terlebih dahulu.', 401);
        }
        return $user;
    }

    private function requireAdmin(): array
    {
        $user = $this->requireLogin();
        if ($user['role'] !== 'admin') {
            throw new ApiError('Hanya admin yang boleh melakukan ini.', 403);
        }
        return $user;
    }

    private function now(): string
    {
        return Carbon::now(self::TZ)->format('Y-m-d H:i:s');
    }

    private function iso(?string $datetime): string
    {
        return $datetime ? Carbon::parse($datetime, self::TZ)->toIso8601String() : '';
    }

    private function isDate(string $d): bool
    {
        return (bool) preg_match('/^\d{4}-\d{2}-\d{2}$/', $d)
            && checkdate((int) substr($d, 5, 2), (int) substr($d, 8, 2), (int) substr($d, 0, 4));
    }

    /* ---------- AUTH ---------- */

    private function auth(Request $request, string $method): JsonResponse
    {
        $action = (string) $request->query('a', '');

        if ($method === 'GET' && $action === 'me') {
            return $this->ok(['user' => $this->user()]);
        }
        if ($method !== 'POST') {
            throw new ApiError('Metode tidak didukung.', 405);
        }

        $b = $request->json()->all();

        return match ($action) {
            'register' => $this->register($b),
            'login' => $this->login($b),
            'google' => $this->google(),
            'logout' => $this->logout(),
            'reset_request' => $this->resetRequest($b),
            'reset_confirm' => $this->resetConfirm($b),
            'change_password' => $this->changePassword($b),
            default => throw new ApiError('Aksi tidak dikenal.', 404),
        };
    }

    private function startSession(int $id, string $username, string $email, string $role): JsonResponse
    {
        session()->regenerate();
        $user = ['id' => $id, 'username' => $username, 'email' => $email, 'role' => $role];
        session(['user' => $user]);
        return $this->ok(['user' => $user]);
    }

    private function register(array $b): JsonResponse
    {
        $username = trim((string) ($b['username'] ?? ''));
        $email = trim((string) ($b['email'] ?? ''));
        $password = (string) ($b['password'] ?? '');

        if (mb_strlen($username) < 3) throw new ApiError('Username minimal 3 karakter.');
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) throw new ApiError('Format email tidak valid.');
        if (strlen($password) < 6) throw new ApiError('Password minimal 6 karakter.');

        $exists = DB::table('users')
            ->whereRaw('LOWER(username) = ?', [strtolower($username)])
            ->orWhereRaw('LOWER(email) = ?', [strtolower($email)])
            ->first();
        if ($exists) {
            throw new ApiError(
                strcasecmp($exists->username, $username) === 0 ? 'Username sudah digunakan.' : 'Email sudah terdaftar.',
                409
            );
        }

        $id = DB::table('users')->insertGetId([
            'username' => $username,
            'email' => $email,
            'password_hash' => Hash::make($password),
            'role' => 'user',
            'created_at' => $this->now(),
        ]);

        return $this->startSession($id, $username, $email, 'user');
    }

    private function login(array $b): JsonResponse
    {
        $identifier = strtolower(trim((string) ($b['identifier'] ?? '')));
        $password = (string) ($b['password'] ?? '');
        if ($identifier === '' || $password === '') {
            throw new ApiError('Username dan password wajib diisi.');
        }

        $user = DB::table('users')
            ->whereRaw('LOWER(username) = ?', [$identifier])
            ->orWhereRaw('LOWER(email) = ?', [$identifier])
            ->first();

        if (!$user || !Hash::check($password, $user->password_hash)) {
            throw new ApiError('Username atau password salah.', 401);
        }

        return $this->startSession((int) $user->id, $user->username, $user->email, $user->role);
    }

    private function google(): JsonResponse
    {
        $email = 'google.user@gmail.com';
        $user = DB::table('users')->where('email', $email)->first();

        if (!$user) {
            $id = DB::table('users')->insertGetId([
                'username' => 'Google User',
                'email' => $email,
                'password_hash' => Hash::make(Str::random(32)),
                'role' => 'user',
                'created_at' => $this->now(),
            ]);
            $user = (object) ['id' => $id, 'username' => 'Google User', 'email' => $email, 'role' => 'user'];
        }

        return $this->startSession((int) $user->id, $user->username, $user->email, $user->role);
    }

    private function logout(): JsonResponse
    {
        session()->forget('user');
        session()->regenerate();
        return $this->ok(['ok' => true]);
    }

    /* ---------- LUPA & GANTI PASSWORD ---------- */

    private function resetRequest(array $b): JsonResponse
    {
        $email = strtolower(trim((string) ($b['email'] ?? '')));
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            throw new ApiError('Format email tidak valid.');
        }

        $user = DB::table('users')->whereRaw('LOWER(email) = ?', [$email])->first();
        if ($user) {
            $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
            $this->sendResetEmail($user->email, $user->username, $code);

            DB::table('password_resets')->whereRaw('LOWER(email) = ?', [$email])->delete();
            DB::table('password_resets')->insert([
                'email' => $user->email,
                'code_hash' => Hash::make($code),
                'expires_at' => Carbon::now(self::TZ)
                    ->addMinutes((int) config('emailjs.minutes'))
                    ->format('Y-m-d H:i:s'),
                'attempts' => 0,
                'created_at' => $this->now(),
            ]);
        }

        // Respons sama untuk email terdaftar maupun tidak
        return $this->ok(['ok' => true]);
    }

    private function resetConfirm(array $b): JsonResponse
    {
        $email = strtolower(trim((string) ($b['email'] ?? '')));
        $code = trim((string) ($b['code'] ?? ''));
        $password = (string) ($b['password'] ?? '');

        if (!preg_match('/^\d{6}$/', $code)) throw new ApiError('Kode harus 6 digit angka.');
        if (strlen($password) < 6) throw new ApiError('Password baru minimal 6 karakter.');

        $reset = DB::table('password_resets')
            ->whereRaw('LOWER(email) = ?', [$email])
            ->orderByDesc('id')
            ->first();

        if (!$reset || Carbon::parse($reset->expires_at, self::TZ)->isPast()) {
            throw new ApiError('Kode tidak valid atau sudah kedaluwarsa. Minta kode baru.');
        }
        if ((int) $reset->attempts >= (int) config('emailjs.max_attempts')) {
            throw new ApiError('Terlalu banyak percobaan. Minta kode baru.', 429);
        }
        if (!Hash::check($code, $reset->code_hash)) {
            DB::table('password_resets')->where('id', $reset->id)->increment('attempts');
            throw new ApiError('Kode salah.');
        }

        DB::table('users')->whereRaw('LOWER(email) = ?', [$email])
            ->update(['password_hash' => Hash::make($password)]);
        DB::table('password_resets')->whereRaw('LOWER(email) = ?', [$email])->delete();

        return $this->ok(['ok' => true]);
    }

    private function changePassword(array $b): JsonResponse
    {
        $user = $this->requireLogin();
        $current = (string) ($b['current'] ?? '');
        $password = (string) ($b['password'] ?? '');

        if (strlen($password) < 6) throw new ApiError('Password baru minimal 6 karakter.');

        $row = DB::table('users')->where('id', $user['id'])->first();
        if (!$row || !Hash::check($current, $row->password_hash)) {
            throw new ApiError('Password lama tidak sesuai.', 401);
        }

        DB::table('users')->where('id', $user['id'])
            ->update(['password_hash' => Hash::make($password)]);

        return $this->ok(['ok' => true]);
    }

    private function sendResetEmail(string $to, string $name, string $code): void
    {
        $cfg = config('emailjs');

        $response = Http::timeout(20)
            ->withHeaders(['Origin' => 'http://localhost'])
            ->post($cfg['url'], [
                'service_id' => $cfg['service_id'],
                'template_id' => $cfg['template_reset'],
                'user_id' => $cfg['public_key'],
                'template_params' => [
                    'to_email' => $to,
                    'name' => $name,
                    'code' => $code,
                    'minutes' => $cfg['minutes'],
                ],
            ]);

        if (!$response->successful()) {
            throw new ApiError('Kode reset gagal dikirim ke email (kode '.$response->status().'). Periksa pengaturan EmailJS di file .env.', 502);
        }
    }

    /* ---------- LAYANAN ---------- */

    private function serviceOut(object $r): array
    {
        return [
            'id' => $r->id,
            'title' => $r->title,
            'desc' => $r->short_desc,
            'longDesc' => $r->long_desc,
            'image' => $r->image,
            'color' => $r->color,
            'accent' => $r->accent,
            'icon' => $r->icon,
            'features' => json_decode((string) $r->features, true) ?: [],
            'duration' => $r->duration,
            'price' => $r->price,
        ];
    }

    private function serviceRow(array $in, string $id, int $position): array
    {
        $title = trim((string) ($in['title'] ?? ''));
        $longDesc = trim((string) ($in['longDesc'] ?? ''));
        if ($title === '' || $longDesc === '') {
            throw new ApiError('Judul dan deskripsi layanan wajib diisi.');
        }

        $image = (string) ($in['image'] ?? '');
        if (str_starts_with($image, 'data:')) {
            $image = $this->saveFile($image, 'services')['path'];
        }

        $features = array_values(array_filter(
            array_map('trim', array_map('strval', (array) ($in['features'] ?? []))),
            fn ($f) => $f !== ''
        ));

        return [
            'id' => $id,
            'title' => mb_substr($title, 0, 150),
            'short_desc' => mb_substr(trim((string) ($in['desc'] ?? $longDesc)), 0, 255),
            'long_desc' => $longDesc,
            'image' => $image,
            'color' => mb_substr((string) ($in['color'] ?? '#eff6ff'), 0, 20),
            'accent' => mb_substr((string) ($in['accent'] ?? '#2563eb'), 0, 20),
            'icon' => (string) ($in['icon'] ?? ''),
            'features' => json_encode($features, JSON_UNESCAPED_UNICODE),
            'duration' => mb_substr((string) ($in['duration'] ?? ''), 0, 60),
            'price' => mb_substr((string) ($in['price'] ?? ''), 0, 60),
            'position' => $position,
        ];
    }

    private function services(Request $request, string $method): JsonResponse
    {
        if ($method === 'GET') {
            $rows = DB::table('services')->orderBy('position')->orderBy('id')->get();
            return $this->ok(['items' => $rows->map(fn ($r) => $this->serviceOut($r))->values()->all()]);
        }

        $this->requireAdmin();
        $b = $request->json()->all();
        $id = (string) $request->query('id', '');
        $sub = (string) $request->query('sub', '');

        if ($method === 'POST' && $sub === 'reset') {
            $items = is_array($b['items'] ?? null) ? $b['items'] : [];
            DB::transaction(function () use ($items) {
                DB::table('services')->delete();
                $position = 0;
                foreach ($items as $item) {
                    $sid = ((string) ($item['id'] ?? '')) ?: 'svc-'.Str::random(8);
                    DB::table('services')->insert($this->serviceRow((array) $item, $sid, $position++));
                }
            });
            return $this->ok(['ok' => true]);
        }

        if ($method === 'POST') {
            $sid = 'svc-'.Str::random(8);
            $position = (int) DB::table('services')->max('position') + 1;
            DB::table('services')->insert($this->serviceRow($b, $sid, $position));
            return $this->ok(['ok' => true, 'id' => $sid]);
        }

        if ($method === 'PUT') {
            $row = DB::table('services')->where('id', $id)->first();
            if (!$row) throw new ApiError('Layanan tidak ditemukan.', 404);

            $new = $this->serviceRow($b, $id, (int) $row->position);
            if ($row->image !== $new['image']) {
                $this->deleteFile($row->image);
            }
            unset($new['id'], $new['position']);
            DB::table('services')->where('id', $id)->update($new);
            return $this->ok(['ok' => true]);
        }

        if ($method === 'DELETE') {
            $row = DB::table('services')->where('id', $id)->first();
            if (!$row) throw new ApiError('Layanan tidak ditemukan.', 404);

            DB::table('services')->where('id', $id)->delete();
            $this->deleteFile($row->image);
            return $this->ok(['ok' => true]);
        }

        throw new ApiError('Metode tidak didukung.', 405);
    }

    /* ---------- JUDUL BAGIAN HOME ---------- */

    private function build(Request $request, string $method): JsonResponse
    {
        if ($method === 'GET') {
            $row = DB::table('build_section')->where('id', 1)->first();
            return $this->ok($row
                ? ['title' => $row->title, 'subtitle' => $row->subtitle]
                : ['title' => '', 'subtitle' => '']);
        }

        if ($method === 'PUT') {
            $this->requireAdmin();
            $b = $request->json()->all();
            $title = trim((string) ($b['title'] ?? ''));
            $subtitle = trim((string) ($b['subtitle'] ?? ''));
            if ($title === '' || $subtitle === '') {
                throw new ApiError('Judul dan deskripsi bagian wajib diisi.');
            }
            DB::table('build_section')->updateOrInsert(['id' => 1], ['title' => $title, 'subtitle' => $subtitle]);
            return $this->ok(['ok' => true]);
        }

        throw new ApiError('Metode tidak didukung.', 405);
    }

    /* ---------- JADWAL (JAM YANG DITUTUP ADMIN) ---------- */

    private function availability(Request $request, string $method): JsonResponse
    {
        // Publik: klien perlu melihat jam yang ditutup
        if ($method === 'GET') {
            $from = (string) $request->query('from', '');
            $to = (string) $request->query('to', '');
            if (!$this->isDate($from) || !$this->isDate($to)) {
                throw new ApiError('Rentang tanggal tidak valid.');
            }

            $rows = DB::table('availability')
                ->whereBetween('blocked_date', [$from, $to])
                ->orderBy('blocked_date')
                ->orderBy('slot_time')
                ->get(['blocked_date', 'slot_time']);

            return $this->ok(['items' => $rows
                ->map(fn ($r) => ['date' => $r->blocked_date, 'time' => substr((string) $r->slot_time, 0, 5)])
                ->values()
                ->all()]);
        }

        // Ubah jadwal: hanya admin
        $this->requireAdmin();
        if ($method !== 'POST') {
            throw new ApiError('Metode tidak didukung.', 405);
        }

        $b = $request->json()->all();
        $date = (string) ($b['date'] ?? '');
        $blocked = (bool) ($b['blocked'] ?? true);
        $times = is_array($b['times'] ?? null) ? $b['times'] : [];

        if (!$this->isDate($date)) {
            throw new ApiError('Tanggal tidak valid.');
        }

        $times = array_values(array_intersect(array_map('strval', $times), self::SLOTS));
        if (!$times) {
            throw new ApiError('Pilih minimal satu jam yang valid.');
        }

        DB::transaction(function () use ($date, $times, $blocked) {
            if ($blocked) {
                foreach ($times as $t) {
                    DB::table('availability')->insertOrIgnore([
                        'blocked_date' => $date,
                        'slot_time' => $t,
                    ]);
                }
            } else {
                DB::table('availability')
                    ->where('blocked_date', $date)
                    ->whereIn('slot_time', $times)
                    ->delete();
            }
        });

        return $this->ok(['ok' => true]);
    }

    /* ---------- BOOKING, RIWAYAT, BUKTI ---------- */

    private function appointmentOut(object $r, $history): array
    {
        return [
            'id' => $r->id,
            'userId' => $r->username,
            'service' => $r->service_id,
            'date' => $r->appt_date,
            'time' => substr((string) $r->appt_time, 0, 5),
            'mode' => $r->mode,
            'name' => $r->name,
            'email' => $r->email,
            'notes' => (string) $r->notes,
            'status' => $r->status,
            'createdAt' => $this->iso($r->created_at),
            'due' => $r->due_at ? Carbon::parse($r->due_at, self::TZ)->toDateString() : null,
            'history' => collect($history)->map(fn ($h) => [
                'stage' => $h->stage,
                'at' => $this->iso($h->created_at),
                'note' => (string) $h->note,
                'kind' => $h->kind,
                'dueAt' => $h->due_at ? Carbon::parse($h->due_at, self::TZ)->toDateString() : null,
                'proof' => $h->proof_path
                    ? ['name' => $h->proof_name, 'type' => $h->proof_type, 'data' => $h->proof_path]
                    : null,
            ])->values()->all(),
        ];
    }

    private function appointments(Request $request, string $method): JsonResponse
    {
        $user = $this->user();
        $id = (string) $request->query('id', '');
        $sub = (string) $request->query('sub', '');

        if ($method === 'GET') {
            if (!$user) {
                return $this->ok(['items' => []]);
            }

            $query = DB::table('appointments as a')
                ->join('users as u', 'u.id', '=', 'a.user_id')
                ->select('a.*', 'u.username');
            if ($user['role'] !== 'admin') {
                $query->where('a.user_id', $user['id']);
            }
            $rows = $query->orderByDesc('a.created_at')->get();

            $history = DB::table('appointment_history')
                ->whereIn('appointment_id', $rows->pluck('id')->all())
                ->orderBy('created_at')
                ->orderBy('id')
                ->get()
                ->groupBy('appointment_id');

            return $this->ok(['items' => $rows
                ->map(fn ($r) => $this->appointmentOut($r, $history[$r->id] ?? collect()))
                ->values()
                ->all()]);
        }

        $user = $this->requireLogin();

        // Tahap / catatan / bukti (admin), atau pembatalan (klien)
        if ($method === 'POST' && $sub === 'history') {
            $appt = DB::table('appointments')->where('id', $id)->first();
            if (!$appt) throw new ApiError('Booking tidak ditemukan.', 404);

            $b = $request->json()->all();
            $stage = (string) ($b['stage'] ?? '');
            if (!in_array($stage, self::STAGES, true)) throw new ApiError('Tahap tidak valid.');

            if ($user['role'] !== 'admin') {
                if ((int) $appt->user_id !== (int) $user['id']) {
                    throw new ApiError('Booking ini bukan milik Anda.', 403);
                }
                if ($stage !== 'cancelled') {
                    throw new ApiError('Klien hanya bisa membatalkan booking.', 403);
                }
            }
            if (in_array($appt->status, ['done', 'cancelled'], true)) {
                throw new ApiError('Booking ini sudah selesai atau dibatalkan.', 409);
            }

            $kind = trim((string) ($b['kind'] ?? ''));
            $kind = mb_substr($kind !== '' ? $kind : 'Catatan Progres', 0, 60);

            // Deadline: admin bisa isi hari; kalau kosong pakai default tahap baru.
            // Tahap tanpa default mempertahankan deadline yang sudah ada.
            $histDays = (isset($b['dueDays']) && $b['dueDays'] !== '') ? max(0, min(365, (int) $b['dueDays'])) : null;
            $days = $histDays ?? (self::DEFAULT_DUE[$stage] ?? null);
            $dueAt = ($days !== null && $days > 0) ? Carbon::now(self::TZ)->addDays($days)->toDateString() : null;
            if ($histDays === 0) {
                $newDue = null;
            } else {
                $newDue = $dueAt ?? $appt->due_at;
            }

            $proof = ['path' => null, 'name' => null, 'type' => null];
            $data = data_get($b, 'proof.data');
            if (is_string($data) && $data !== '') {
                $saved = $this->saveFile($data, 'proofs');
                $proof = [
                    'path' => $saved['path'],
                    'name' => mb_substr((string) data_get($b, 'proof.name', 'file'), 0, 250),
                    'type' => mb_substr($saved['type'], 0, 120),
                ];
            }

            DB::transaction(function () use ($id, $stage, $b, $kind, $proof, $dueAt, $newDue, $user) {
                DB::table('appointment_history')->insert([
                    'appointment_id' => $id,
                    'stage' => $stage,
                    'note' => trim((string) ($b['note'] ?? '')),
                    'kind' => $kind,
                    'proof_name' => $proof['name'],
                    'proof_type' => $proof['type'],
                    'proof_path' => $proof['path'],
                    'due_at' => $dueAt,
                    'created_by' => $user['username'],
                    'created_at' => $this->now(),
                ]);
                DB::table('appointments')->where('id', $id)->update(['status' => $stage, 'due_at' => $newDue]);
            });

            return $this->ok(['ok' => true]);
        }

        // Ubah deadline booking (admin): hitung ulang dari hari ini, atau geser (+/-) dari batas sekarang
        if ($method === 'POST' && $sub === 'deadline') {
            if ($user['role'] !== 'admin') throw new ApiError('Hanya admin yang boleh mengubah deadline.', 403);
            $appt = DB::table('appointments')->where('id', $id)->first();
            if (!$appt) throw new ApiError('Booking tidak ditemukan.', 404);
            if (in_array($appt->status, ['done', 'cancelled'], true)) {
                throw new ApiError('Booking sudah selesai atau dibatalkan.', 409);
            }

            $b = $request->json()->all();
            $today = Carbon::now(self::TZ)->startOfDay();
            if (array_key_exists('shift', $b)) {
                $shift = max(-365, min(365, (int) $b['shift']));
                $base = $appt->due_at ? Carbon::parse($appt->due_at, self::TZ)->startOfDay() : $today;
                $newDue = $base->copy()->addDays($shift);
            } elseif (array_key_exists('days', $b)) {
                $days = max(0, min(365, (int) $b['days']));
                $newDue = $days > 0 ? $today->copy()->addDays($days) : null;
            } else {
                throw new ApiError('Isi jumlah hari atau geseran.');
            }

            $newDueStr = $newDue ? $newDue->format('Y-m-d') : null;

            // Deadline hanya disimpan di booking; tidak dicatat sebagai baris riwayat
            DB::table('appointments')->where('id', $id)->update(['due_at' => $newDueStr]);

            return $this->ok(['ok' => true, 'due' => $newDueStr]);
        }

        // Klien membuat booking baru
        if ($method === 'POST') {
            if ($user['role'] === 'admin') throw new ApiError('Admin tidak membuat booking.', 403);

            $b = $request->json()->all();
            $service = (string) ($b['service'] ?? '');
            $date = (string) ($b['date'] ?? '');
            $time = (string) ($b['time'] ?? '');
            $mode = mb_substr((string) ($b['mode'] ?? 'Online'), 0, 40);
            $name = trim((string) ($b['name'] ?? ''));
            $email = trim((string) ($b['email'] ?? ''));
            $notes = trim((string) ($b['notes'] ?? ''));

            if (!DB::table('services')->where('id', $service)->exists()) {
                throw new ApiError('Layanan tidak ditemukan.');
            }
            if (!$this->isDate($date)) {
                throw new ApiError('Tanggal tidak valid.');
            }
            if (!preg_match('/^\d{2}:\d{2}$/', $time)) throw new ApiError('Jam tidak valid.');
            if (!in_array($time, self::SLOTS, true)) throw new ApiError('Jam tidak tersedia. Silakan pilih jam lain.');
            if (mb_strlen($name) < 3) throw new ApiError('Nama lengkap minimal 3 karakter.');
            if (!filter_var($email, FILTER_VALIDATE_EMAIL)) throw new ApiError('Format email tidak valid.');
            if (mb_strlen($notes) > 40000) throw new ApiError('Deskripsi terlalu panjang (maks. 5.000 kata).');

            // Jam yang ditutup admin tidak bisa dibooking
            $closed = DB::table('availability')
                ->where('blocked_date', $date)
                ->where('slot_time', $time)
                ->exists();
            if ($closed) throw new ApiError('Jam ini tidak tersedia. Silakan pilih jam lain.', 409);

            $taken = DB::table('appointments')
                ->where('appt_date', $date)
                ->where('appt_time', $time)
                ->where('status', '<>', 'cancelled')
                ->exists();
            if ($taken) throw new ApiError('Jam tersebut sudah dibooking. Silakan pilih jam lain.', 409);

            $newId = 'apt'.Str::random(12);
            $created = $this->now();

            DB::transaction(function () use ($newId, $user, $service, $date, $time, $mode, $name, $email, $notes, $created) {
                DB::table('appointments')->insert([
                    'id' => $newId,
                    'user_id' => $user['id'],
                    'service_id' => $service,
                    'appt_date' => $date,
                    'appt_time' => $time,
                    'mode' => $mode,
                    'name' => $name,
                    'email' => $email,
                    'notes' => $notes,
                    'status' => 'pending',
                    'created_at' => $created,
                ]);
                DB::table('appointment_history')->insert([
                    'appointment_id' => $newId,
                    'stage' => 'pending',
                    'note' => 'Booking dibuat oleh klien',
                    'kind' => 'Catatan Progres',
                    'created_by' => $user['username'],
                    'created_at' => $created,
                ]);
            });

            return $this->ok(['ok' => true, 'id' => $newId]);
        }

        // Hapus booking (admin)
        if ($method === 'DELETE') {
            if ($user['role'] !== 'admin') throw new ApiError('Hanya admin yang boleh menghapus booking.', 403);

            DB::table('appointment_history')->where('appointment_id', $id)
                ->pluck('proof_path')
                ->each(fn ($p) => $this->deleteFile($p));
            DB::table('appointments')->where('id', $id)->delete();

            return $this->ok(['ok' => true]);
        }

        throw new ApiError('Metode tidak didukung.', 405);
    }

    /* ---------- KLIEN (admin) ---------- */

    private function users(Request $request, string $method): JsonResponse
    {
        if ($method !== 'GET') throw new ApiError('Metode tidak didukung.', 405);
        $this->requireAdmin();

        $rows = DB::table('users')->select('id', 'username', 'email', 'role')->orderBy('username')->get();
        return $this->ok(['items' => $rows->values()->all()]);
    }

    /* ---------- FILE ---------- */

    private function saveFile(string $dataUrl, string $folder): array
    {
        if (!preg_match('#^data:([a-z0-9.+/-]+);base64,(.+)$#is', $dataUrl, $m)) {
            throw new ApiError('Format file tidak valid.');
        }
        $mime = strtolower($m[1]);
        $bin = base64_decode($m[2], true);
        if ($bin === false) throw new ApiError('File rusak atau tidak bisa dibaca.');
        if (strlen($bin) > 2 * 1024 * 1024) throw new ApiError('Ukuran file maksimal 2 MB.');

        $ext = match ($mime) {
            'image/jpeg' => 'jpg',
            'image/png' => 'png',
            'image/webp' => 'webp',
            'image/gif' => 'gif',
            'application/pdf' => 'pdf',
            default => 'bin',
        };

        $dir = public_path('uploads/'.$folder);
        if (!is_dir($dir)) {
            mkdir($dir, 0775, true);
        }

        $name = Str::random(16).'.'.$ext;
        file_put_contents($dir.DIRECTORY_SEPARATOR.$name, $bin);

        return ['path' => "uploads/$folder/$name", 'type' => $mime];
    }

    private function deleteFile(?string $path): void
    {
        if ($path && str_starts_with($path, 'uploads/')) {
            @unlink(public_path($path));
        }
    }
}