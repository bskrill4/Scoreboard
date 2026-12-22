# Local dev server: `ruby server.rb [port]` (default 5173).
# Same as `ruby -run -e httpd .` but tells the browser to re-check every file on
# each load (a quick 304 when nothing changed), so edits never hide behind
# Chrome's cache.
require 'webrick'

port = (ARGV[0] || 5173).to_i
server = WEBrick::HTTPServer.new(
  Port: port,
  BindAddress: '127.0.0.1', # localhost only: don't serve this folder (and .git) to the network
  DocumentRoot: __dir__,
  AccessLog: [],
  RequestCallback: ->(_req, res) { res['Cache-Control'] = 'no-cache' }
)
# The pick and best-bet ledgers' backup (js/ledger.js): GET /ledger reads it, POST
# /ledger replaces it (the page merges before writing). Kept out of git (.gitignore).
require 'json'
require 'fileutils'
# Only this page may write it: any other site open in the browser can send a POST
# here too (see server.py).
hosts = ["localhost:#{port}", "127.0.0.1:#{port}"]
hosts += ['localhost', '127.0.0.1'] if port == 80
origins = hosts.map { |h| "http://#{h}" }
ledger = File.join(__dir__, 'data', 'ledger.json')
server.mount_proc('/ledger') do |req, res|
  res['Cache-Control'] = 'no-cache'
  if req.request_method == 'POST'
    origin = req['Origin']
    raise WEBrick::HTTPStatus::Forbidden unless hosts.include?(req['Host'].to_s.downcase) && (origin.nil? || origins.include?(origin.downcase))
    raise WEBrick::HTTPStatus::UnsupportedMediaType unless req['Content-Type'].to_s.split(';').first.to_s.strip.downcase == 'application/json'
    body = req.body.to_s
    raise WEBrick::HTTPStatus::BadRequest if body.empty? || body.bytesize > 4 * 1024 * 1024
    data = JSON.parse(body) rescue nil
    raise WEBrick::HTTPStatus::BadRequest unless data.is_a?(Hash)
    FileUtils.mkdir_p(File.dirname(ledger))
    File.write("#{ledger}.tmp", JSON.generate(data))
    File.rename("#{ledger}.tmp", ledger)
    res.status = 204
  else
    res['Content-Type'] = 'application/json'
    res.body = File.exist?(ledger) ? File.read(ledger) : '{}'
  end
end
trap('INT') { server.shutdown }
trap('TERM') { server.shutdown }
puts "Scoreboard on http://localhost:#{port}"
server.start
