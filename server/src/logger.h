#pragma once

#include <iostream>
#include <chrono>
#include <string>
#include <mutex>
#include <source_location>

struct MyFormat {
  std::string_view str;
  std::source_location loc;

  MyFormat(
      const char* str,
      const std::source_location& loc =
        std::source_location::current()) : str(str), loc(loc) {}
};


enum { LOG_TRACE, LOG_DEBUG, LOG_INFO, LOG_WARN, LOG_ERROR };

void log_set_file(char *filename);
void log_log(int level, const char *file, int line, const char *fmt, ...);

template <typename... Args> void log_trace(const MyFormat& format, Args&&... args);
template <typename... Args> void log_debug(const MyFormat& format, Args&&... args);
template <typename... Args> void log_info(const MyFormat& format, Args&&... args);
template <typename... Args> void log_warn(const MyFormat& format, Args&&... args);
template <typename... Args> void log_error(const MyFormat& format, Args&&... args);

#ifdef LOGGER_MAIN

static std::ostream& outstream = std::cout;
static int logger_level = LOG_TRACE;
static std::mutex logger_mutex;
static const char *logger_level_names[] = {"TRACE", "DEBUG", " INFO", " WARN", "ERROR", "FATAL"};

template <typename... Args>
void log_trace(const MyFormat& format, Args&&... args) { log_log(LOG_TRACE, format, std::make_format_args(args...)); }

template <typename... Args>
void log_debug(const MyFormat& format, Args&&... args) { log_log(LOG_DEBUG, format, std::make_format_args(args...)); }

template <typename... Args>
void log_info(const MyFormat& format, Args&&... args) { log_log(LOG_INFO, format, std::make_format_args(args...)); }

template <typename... Args>
void log_warn(const MyFormat& format, Args&&... args) { log_log(LOG_WARN, format, std::make_format_args(args...)); }

template <typename... Args>
void log_error(const MyFormat& format, Args&&... args) { log_log(LOG_ERROR, format, std::make_format_args(args...)); }


void log_log(int level, const MyFormat& format, std::format_args args) {
   if (level >= logger_level) {
      auto lock = std::unique_lock(logger_mutex);
      auto now = std::chrono::system_clock::now();
      outstream 
         << std::format("{0:%T}", now)
         << std::format(" {} ", logger_level_names[level])
         << std::vformat(format.str, args);
      if (level <= LOG_TRACE) {
         outstream << std::format(" in {}", format.loc.function_name());
      }
      outstream << std::endl;
   }
}

#endif


