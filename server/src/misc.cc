#define CPPHTTPLIB_OPENSSL_SUPPORT
#define LOGGER_MAIN

#include <algorithm>
#include <filesystem>
#include <fstream>
#include <string>
#include <iostream>
#include <mutex>
#include <chrono>
#include "httplib.h"
#include "logger.h"

using namespace std;
using namespace httplib;

struct SavedFileInfo {
   string indexHtml;
   std::filesystem::file_time_type indexTime;
   mutex info_mutex;

   SavedFileInfo() : 
      indexTime(std::chrono::file_clock::from_sys(chrono::system_clock::from_time_t(0))) {}
};

static SavedFileInfo savedFileInfo;

void access_logger(const Request &req, const Response &res) {
   log_info("{} {} - {} {}b - [{}]", req.method, req.path, res.status, res.body.size(), req.get_header_value("User-Agent"));
}

void error_logger(const Error &err, const Request *req) {
   const auto request = req ? std::format("{} {} {}", req->method, req->path, req->version) : "no-request";
   log_warn("{} - {}", request, to_string(err));
}

void refresh_index_html(const string& appDataDir) {
   const auto lock = std::unique_lock(savedFileInfo.info_mutex);
   const auto p = std::filesystem::path(appDataDir) / "html/index.html";
   const auto tm = std::filesystem::last_write_time(p);
   if (tm > savedFileInfo.indexTime) {
      auto f = std::ifstream(p, std::ios::in | std::ios::binary);
      const auto sz = std::filesystem::file_size(p);
      auto result = std::string(sz, '\0');
      f.read(result.data(), sz);
      savedFileInfo.indexHtml = result;
   }
}
const static string NO_MATCH = "\n\n";

string does_content_match(const std::filesystem::path& filename, const std::regex& expr) {
   auto inp = std::ifstream(filename.string(), std::ios::in | std::ios::binary);
   if (inp.is_open()) {
      std::string line;
      while (std::getline(inp, line)) {
         if (std::regex_search(line, expr))
            return line;
      }
      inp.close();
   }
   return NO_MATCH;
}

const char* ws2 = " \t\n\r\f\v";

inline void rtrim(std::string& s, const char* t = ws2) {
    s.erase(s.find_last_not_of(t) + 1);
}

inline void ltrim(std::string& s, const char* t = ws2) {
    s.erase(0, s.find_first_not_of(t));
}

inline void trim(std::string& s, const char* t = ws2) {
   ltrim(s, t);
   rtrim(s, t);
}

int main(int argc, char **argv) {
   map<string,string> map;
   for (int i=1; i < (argc-1); i += 2) {
      map[argv[i]] = argv[i+1];
   }
   if (!map.contains("-port") || !map.contains("-data") || !map.contains("-appdata")) {
      cout << "usage: misc -port {portnum} -data {data dir} -appdata {appdata dir}\n";
      return 1;
   }

   int port = stoi(map["-port"]);
   string dataDir = map["-data"];
   string appDataDir = map["-appdata"];
   if (!appDataDir.ends_with("/")) appDataDir.append("/");
   if (!dataDir.ends_with("/")) dataDir.append("/");
   string certFile = appDataDir + "cert/cert.pem";
   string keyFile = appDataDir + "cert/key.pem";

   log_info("Misc server starting on port {} datadir {} appdir {} {} {}", port, dataDir, appDataDir, certFile, keyFile);

   SSLServer server {certFile.c_str(), keyFile.c_str()};

   server.set_file_extension_and_mimetype_mapping("html", "text/html");
   server.set_file_extension_and_mimetype_mapping("htm", "text/html");
   server.set_file_extension_and_mimetype_mapping("css", "text/css");
   server.set_file_extension_and_mimetype_mapping("js", "text/javascript");
   server.set_file_extension_and_mimetype_mapping("json", "application/json");
   server.set_file_extension_and_mimetype_mapping("xml", "application/xml");
   server.set_file_extension_and_mimetype_mapping("png", "image/png");
   server.set_file_extension_and_mimetype_mapping("jpg", "image/jpeg");
   server.set_file_extension_and_mimetype_mapping("jpeg", "image/jpeg");
   server.set_file_extension_and_mimetype_mapping("gif", "image/gif");
   server.set_file_extension_and_mimetype_mapping("svg", "image/svg+xml");
   server.set_file_extension_and_mimetype_mapping("ico", "image/x-icon");
   server.set_file_extension_and_mimetype_mapping("pdf", "application/pdf");
   server.set_file_extension_and_mimetype_mapping("zip", "application/zip");
   server.set_file_extension_and_mimetype_mapping("txt", "text/plain");
   server.set_file_extension_and_mimetype_mapping("md", "text/plain");

   server.set_logger(access_logger);
   server.set_error_logger(error_logger);

   server.set_error_handler([](const Request &req, Response &res) {
      if (res.status == 404) {
         res.set_content(R"xx(
            <!DOCTYPE html>
            <html lang="en" dir="ltr">
            <meta charset="utf-8">
            <title>Not Found</title>
            <style>
               *{margin:0;padding:0}
               body{background:#fff;font:15px/1.6 sans-serif;color:#333}
               .content{margin:7% auto 0;padding:2em 1em 1em;max-width:640px;background:#eee}
               img{float:left;margin:0 2em 2em 0}
               a img{border:0}
               h1{margin-top:1em;font-size:1.2em}
               p{margin:.7em 0 1em}
               a{color:#0645AD;text-decoration:none}
               a:hover{text-decoration:underline}
               em{font-style:normal;color:#777}
            </style>
            <div class="content" role="main">
               <a href="/"><img src="/appdata/img/misc.png" width=135></a>
               <h1>Page not found</h1>
               <p>
                  <em>
                     <script>document.write(window.location.pathname)</script>
                  </em>
               </p>
               <p>We could not find the above page on our servers.</p>
               <div style="clear:both;"></div>
               <p>Alternatively, you can visit the <a href="/">Main Page</a> or read <a href="https://en.wikipedia.org/wiki/HTTP_404">more information</a> about this type of error.</p>
            </div>

            </html>
            )xx", "text/html");
      }
   });

   bool rc;
   rc = server.set_mount_point("/data/", dataDir, {{"Cache-Control", "no-cache, no-store, must-revalidate"}});
   if (!rc) {
      log_error("Cannot mount '{}' to '{}'. Directory may not exist.", "/data/", dataDir);
      return 1;
   }

   rc = server.set_mount_point("/dataimg/", dataDir, {{"Cache-Control", "max-age=31536000"}});
   if (!rc) {
      log_error("Cannot mount '{}' to '{}'. Directory may not exist.", "/dataimg/", dataDir);
      return 1;
   }

   rc = server.set_mount_point("/appdata/", appDataDir + "html/", {{"Cache-Control", "max-age=31536000"}});
   if (!rc) {
      log_error("Cannot mount '{}' to '{}'. Directory may not exist.", "/appdata/", appDataDir + "html/");
      return 1;
   }

   server.Get("/", [](const Request &req, Response &res) {
      res.set_redirect("/app/Misc");
   });

   server.Get("/app/", [](const Request &req, Response &res) {
      res.set_redirect("/app/Misc");
   });

   server.Get("/app/(.*)", [&](const Request &req, Response &res) {
      auto page = req.matches.str().substr(5);
      log_info("got <{}>", page);
      if (page.ends_with(".png") || page.ends_with(".jpg") || page.ends_with(".jpeg") || page.ends_with(".gif") || page.ends_with(".svg")) {
         res.set_redirect("/dataimg/" + page);
      } else {
         refresh_index_html(appDataDir);
         res.set_header("Cache-Control", "no-cache, no-store, must-revalidate");
         res.set_content(savedFileInfo.indexHtml, "text/html");
      }
   });

   server.Get("/comms/:command/:args", [&](const Request &req, Response &res) {
      auto command = req.path_params.at("command");
      auto args = req.path_params.at("args");
      if (command == "listing") {
         auto content = string("Files matching: ");
         content.append(args).append("\n\n");
         const auto regex = std::regex(args, std::regex_constants::icase);
         std::vector<string> list;
         for (const auto &e : std::filesystem::directory_iterator(dataDir)) {
            if (e.is_regular_file() && e.path().extension() == ".md") {
               const auto &fname = e.path().filename().string();
               if (std::regex_search(fname, regex)) {
                  list.push_back(fname);
               }
            }
         }
         std::sort(list.begin(), list.end());
         for (const auto &s : list) {
            content.append("* [[");
            content.append(s.substr(0, s.size() - 3));
            content.append("]]\n");
         }
         res.set_header("Cache-Control", "no-cache, no-store, must-revalidate");
         res.set_content(content, "text/html");
      } else if (command == "search") {
         auto content = string("Files with content matching: ");
         content.append(args).append("\n\n");
         const auto regex = std::regex(args, std::regex_constants::icase);
         std::vector<string> list;
         for (const auto &e : std::filesystem::directory_iterator(dataDir)) {
            if (e.is_regular_file() && e.path().extension() == ".md") {
               auto match = does_content_match(e.path(), regex);
               if (match != NO_MATCH) {
                  const auto &fname = e.path().filename().string();
                  string c = "* [[";
                  c.append(fname.substr(0, fname.size() - 3));
                  c.append("]]\n   * _");
                  if (match.size() > 50) {
                     match = match.substr(0, 50) + "...";
                  }
                  trim(match);
                  std::replace(match.begin(), match.end(), '_', ' ');
                  c.append(match);
                  c.append("_\n");
                  list.push_back(c);
               }
            }
         }
         std::sort(list.begin(), list.end());
         for (const auto &s : list) {
            content.append(s);
         }
         res.set_header("Cache-Control", "no-cache, no-store, must-revalidate");
         res.set_content(content, "text/html");
      } else {
         res.status = 502;
         res.set_content("Unknown command: " + command, "text/plain");
      }
   });
   
   server.Post("/data/:file", [&](const Request &req, Response &res) {
      auto filename = req.path_params.at("file");
      if (filename.find("..") == string::npos) {
         auto ofs = ofstream(dataDir + filename, ios::binary);
         ofs << req.body;
      }
      res.set_content("done", "text/plain");
   });

   rc = server.listen("misc.local", port);
   log_info("Done with ret {}", rc);
   return rc;
}
